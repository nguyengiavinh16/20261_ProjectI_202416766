/**
 * Chức năng: xem metrics thực, biểu đồ actual/predicted, training loss,
 * các thử nghiệm hyperparameter và kết quả tối ưu tồn kho, tải artifact.
 * Dữ liệu lấy từ job.result backend; không phát sinh kết quả demo/fake.
 * Khi thêm metric ở Python, cập nhật type + ô metrics tại đây.
 */
import { ArrowDownToLine, BarChart3, FileJson, LineChart as LineIcon } from 'lucide-react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../../services/api';
import { EmptyState, formatNumber, MetricCard } from '../../components/ui/Shared';
import type { ExperimentJob, Metrics } from '../../types';
import { ProgressPanel } from '../experiments/ProgressPanel';
const files:Record<string,string>={predictions:'Dự báo CSV',configuration:'Cấu hình JSON',model:'Model joblib',lstm_model:'LSTM weights',preprocessing:'Preprocessing joblib'};
function MetricSection({metrics,title}: {metrics:Metrics;title:string}){
  return <div className="block-section"><div className="section-heading"><h3>{title}</h3></div><div className="mini-metrics">
    <MetricCard label="MAE" value={formatNumber(metrics.mae,4)}/><MetricCard label="RMSE" value={formatNumber(metrics.rmse,4)}/>
    <MetricCard label="WAPE" value={metrics.wape_percent==null?'—':`${formatNumber(metrics.wape_percent,2)}%`}/><MetricCard label="R²" value={formatNumber(metrics.r2,4)}/>
  </div></div>;
}
export function ExperimentResults({job}: {job:ExperimentJob}) {
  if(job.status!=='completed'||!job.result)return <ProgressPanel job={job}/>;
  const r=job.result;
  const graph=r.prediction_preview.map((p,i)=>({step:p.date?.slice(0,10)??String(p.row_index??i),actual:p.actual,predicted:p.predicted}));
  return <div className="results-content"><div className="summary-ribbon"><span>Model <strong>{r.model_key}</strong></span><span>Train <strong>{r.split_sizes.train??'—'}</strong></span><span>Validation <strong>{r.split_sizes.validation??'—'}</strong></span><span>Test <strong>{r.split_sizes.test??'—'}</strong></span><span>Predictions <strong>{r.prediction_count}</strong></span></div>
    <div className="metrics-columns"><MetricSection title="Validation metrics" metrics={r.validation_metrics}/><MetricSection title="Test metrics (holdout)" metrics={r.test_metrics}/></div>
    <div className="block-section"><div className="section-heading"><h3><LineIcon size={19}/> Actual vs Predicted</h3><small>Preview tối đa 150 mẫu test; tải CSV để xem đầy đủ</small></div>
      {graph.length?<div className="chart-box"><ResponsiveContainer width="100%" height="100%"><LineChart data={graph} margin={{top:12,right:12,bottom:8,left:4}}>
        <CartesianGrid stroke="#edf0f6" strokeDasharray="4 4"/><XAxis dataKey="step" minTickGap={30} tick={{fontSize:11}}/><YAxis width={72} tick={{fontSize:11}}/>
        <Tooltip/><Legend/><Line name="Actual" type="monotone" dataKey="actual" stroke="#0c8a83" strokeWidth={2.4} dot={false}/>
        <Line name="Predicted" type="monotone" dataKey="predicted" stroke="#6c67c2" strokeWidth={2.4} dot={false}/>
      </LineChart></ResponsiveContainer></div>:<EmptyState title="Không có preview" description="Dữ liệu đầy đủ có thể nằm trong artifact predictions.csv."/>}</div>
    {r.training_history.length>0&&<div className="block-section"><div className="section-heading"><h3><BarChart3 size={19}/> Training history</h3><small>LSTM train / validation MSE</small></div>
      <div className="chart-box small"><ResponsiveContainer width="100%" height="100%"><LineChart data={r.training_history}>
      <CartesianGrid stroke="#edf0f6" strokeDasharray="4 4"/><XAxis dataKey="epoch"/><YAxis width={72}/><Tooltip/><Legend/>
      <Line name="Train MSE" dataKey="train_mse" stroke="#0c8a83" strokeWidth={2} dot={false}/>
      <Line name="Validation MSE" dataKey="val_mse" stroke="#6c67c2" strokeWidth={2} dot={false}/>
      </LineChart></ResponsiveContainer></div></div>}
    {r.inventory&&<div className="block-section"><div className="section-heading"><h3>Inventory optimization</h3><small>Áp dụng sau dự báo</small></div><div className="mini-metrics">
      <MetricCard label="Expected cost" value={formatNumber(r.inventory.estimated_expected_total_cost)}/><MetricCard label="Realized cost" value={formatNumber(r.inventory.realized_total_cost)}/>
      <MetricCard label="Holding cost" value={formatNumber(r.inventory.realized_holding_cost)}/><MetricCard label="Stockout rate" value={`${formatNumber(r.inventory.realized_stockout_rate*100)}%`}/>
      </div><p className="info-note">{r.inventory.note}</p></div>}
    <div className="two-col-results"><div className="block-section"><div className="section-heading"><h3>Chosen parameters</h3><FileJson size={17}/></div><pre className="code-block">{JSON.stringify(r.chosen_params,null,2)}</pre></div>
      <div className="block-section"><div className="section-heading"><h3>Hyperparameter trials</h3></div>{r.search_history.length?<div className="table-scroll"><table><thead><tr><th>Trial</th><th>Validation MAE</th><th>Parameters</th></tr></thead><tbody>
        {r.search_history.map(item=><tr key={item.trial}><td>#{item.trial}</td><td>{formatNumber(item.metrics.mae,4)}</td><td><code>{JSON.stringify(item.params)}</code></td></tr>)}
      </tbody></table></div>:<p className="muted">Random Search không được bật trong thí nghiệm này.</p>}</div></div>
    <div className="block-section"><div className="section-heading"><h3>Export artifacts</h3><small>File được backend tạo từ lần chạy này</small></div><div className="download-actions">
      {r.artifacts.map(kind=><a className="btn btn-secondary" key={kind} href={api.download(job.id,kind)}><ArrowDownToLine size={16}/>{files[kind]??kind}</a>)}
    </div></div>
    {r.notes.length>0&&<details className="notes"><summary>Ghi chú và giới hạn phương pháp</summary><ul>{r.notes.map((note,i)=><li key={i}>{note}</li>)}</ul></details>}
  </div>;
}
