/**
 * ResultPanel: hiển thị metrics, biểu đồ actual-vs-predicted, loss history,
 * kết quả tồn kho và link tải artifacts. Không tính toán lại metric trong UI.
 * Chỉ đọc JSON từ API; biểu đồ giới hạn 150 dòng preview, file CSV chứa đầy đủ.
 */
import { AreaChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDownToLine, Award, TrendingUp } from 'lucide-react';
import { artifactUrl } from '../api/client';
import type { ExperimentJob, Metrics } from '../types';

const names: Record<string, string> = {
  predictions: 'Dự báo đầy đủ (.csv)', configuration: 'Cấu hình (.json)',
  model: 'Model sklearn (.joblib)', lstm_model: 'LSTM weights (.pt)', preprocessing: 'Preprocessing (.joblib)',
};

function MetricTiles({ metrics, label }: { metrics: Metrics; label: string }) {
  return <div className="metrics-block"><h4>{label}</h4><div className="metrics-grid">
    {([['MAE', metrics.mae], ['RMSE', metrics.rmse], ['WAPE', metrics.wape_percent], ['R²', metrics.r2]] as const)
      .map(([name, value]) => <div className="metric" key={name}><span>{name}</span>
        <strong>{value === null ? '—' : Number(value).toLocaleString(undefined, { maximumFractionDigits: 3 })}{name === 'WAPE' && value !== null ? '%' : ''}</strong></div>)}
  </div></div>;
}

export function ResultPanel({ job }: { job: ExperimentJob }) {
  if (!job.result) return null;
  const result = job.result;
  const chart = result.prediction_preview.map((p, index) => ({
    name: p.date?.slice(0, 10) ?? String(p.row_index ?? index), actual: p.actual, predicted: p.predicted,
  }));
  return <section className="panel">
    <div className="section-title"><span className="step">04</span><h2>Kết quả</h2><Award size={18}/></div>
    <p className="helper">Holdout test giữ riêng, không dùng để chọn hyperparameters hoặc số lượng đặt hàng.</p>
    <div className="result-summary"><span className="pill success">Model: {result.model_key}</span>
      <span className="pill">Train {result.split_sizes.train}</span><span className="pill">Val {result.split_sizes.validation}</span>
      <span className="pill">Test {result.split_sizes.test}</span></div>
    <MetricTiles label="Validation" metrics={result.validation_metrics}/>
    <MetricTiles label="Test (holdout)" metrics={result.test_metrics}/>
    <div className="chart-title"><TrendingUp size={18}/><h3>Dự báo vs giá trị thực</h3></div>
    <div className="chart-container"><ResponsiveContainer width="100%" height="100%"><LineChart data={chart} margin={{top: 10, right: 12, left: 4, bottom: 4}}>
      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb"/><XAxis dataKey="name" tick={{fontSize: 11}} minTickGap={30}/>
      <YAxis width={65} tick={{fontSize: 11}}/><Tooltip/><Legend/><Line type="monotone" dataKey="actual" name="Thực tế" dot={false} stroke="#0d9488" strokeWidth={2}/>
      <Line type="monotone" dataKey="predicted" name="Dự báo" dot={false} stroke="#5b67c9" strokeWidth={2}/>
    </LineChart></ResponsiveContainer></div>
    <p className="helper">Biểu đồ tối đa 150 quan sát đầu tiên của tập test; dữ liệu đầy đủ trong predictions.csv.</p>
    {result.training_history.length > 0 && <><h3>LSTM training history</h3>
      <div className="chart-container small"><ResponsiveContainer width="100%" height="100%"><LineChart data={result.training_history}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb"/><XAxis dataKey="epoch"/><YAxis/><Tooltip/><Legend/>
        <Line type="monotone" dataKey="train_mse" name="Training MSE" dot={false} stroke="#0d9488"/>
        <Line type="monotone" dataKey="val_mse" name="Validation MSE" dot={false} stroke="#5b67c9"/>
      </LineChart></ResponsiveContainer></div></>}
    {result.inventory && <div className="inventory-summary"><h3>Tối ưu tồn kho</h3>
      <div className="metrics-grid"><div className="metric"><span>Expected cost (scenario)</span><strong>{result.inventory.estimated_expected_total_cost.toFixed(2)}</strong></div>
        <div className="metric"><span>Realized test cost</span><strong>{result.inventory.realized_total_cost.toFixed(2)}</strong></div>
        <div className="metric"><span>Holding cost</span><strong>{result.inventory.realized_holding_cost.toFixed(2)}</strong></div>
        <div className="metric"><span>Stockout rate</span><strong>{(result.inventory.realized_stockout_rate * 100).toFixed(1)}%</strong></div>
      </div><p className="helper">{result.inventory.note}</p></div>}
    <div className="columns-two"><div><h3>Best model configuration</h3><pre className="code-preview">{JSON.stringify(result.chosen_params, null, 2)}</pre></div>
      <div><h3>Hyperparameter search</h3><div className="data-table-container"><table><thead><tr><th>Trial</th><th>Val MAE</th></tr></thead><tbody>
        {result.search_history.map(t => <tr key={t.trial}><td>#{t.trial}</td><td>{t.metrics.mae.toFixed(4)}</td></tr>)}
      </tbody></table></div></div></div>
    <h3>Xuất artifacts</h3><div className="download-links">{result.artifacts.map(kind => <a key={kind} className="btn ghost" href={artifactUrl(job.id, kind)}>
      <ArrowDownToLine size={16}/>{names[kind] ?? kind}</a>)}</div>
    <details><summary>Lưu ý phương pháp và giới hạn</summary><ul>{result.notes.map(note => <li key={note}>{note}</li>)}</ul></details>
  </section>;
}
