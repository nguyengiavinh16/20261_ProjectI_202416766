/**
 * Chức năng: chọn experiment đã hoàn thành và hiển thị metrics/charts/artifacts.
 * Cho phép đối chiếu 2 thí nghiệm, cảnh báo khi khác dataset/target vì các số
 * MAE/RMSE ở thang đo khác nhau không nên kết luận mô hình nào tốt hơn.
 */
import { useEffect, useState } from 'react';
import { ArrowLeft, BarChart3, GitCompare, Plus } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import { EmptyState, formatDate, formatNumber, PageHeader } from '../components/ui/Shared';
import { ExperimentResults } from '../features/results/ExperimentResults';
export function ResultsPage({id}: {id?:string}) {
  const {jobs}=useStudio();const completed=jobs.filter(j=>j.status==='completed'&&j.result);
  const [selectedId,setSelectedId]=useState('');const [compareId,setCompareId]=useState('');
  useEffect(()=>{if(id)setSelectedId(id);},[id]);
  const selected=completed.find(j=>j.id===(id??selectedId))??(id?undefined:completed[0]);
  const compared=completed.find(j=>j.id===compareId&&j.id!==selected?.id);
  const comparable=!!selected&&!!compared&&selected.config.dataset_id===compared.config.dataset_id&&selected.config.target_column===compared.config.target_column&&selected.config.task===compared.config.task&&
    selected.config.group_column===compared.config.group_column&&selected.config.group_value===compared.config.group_value&&
    selected.config.time_column===compared.config.time_column&&selected.config.validation_size===compared.config.validation_size&&
    selected.config.test_size===compared.config.test_size&&selected.config.horizon===compared.config.horizon;
  return <><PageHeader eyebrow="WORKSPACE / RESULTS" title="Results & Analytics" description="Đánh giá mô hình bằng metrics thực trên validation/test và tải artifact." action={<button className="btn btn-secondary" onClick={()=>go('experiments')}><BarChart3 size={17}/> All experiments</button>}/>
    {!selected?<EmptyState title="Chưa có kết quả" description="Hãy hoàn thành một experiment để xem metrics, biểu đồ và file dự báo." icon={<BarChart3 size={24}/>} action={<button className="btn btn-primary" onClick={()=>go('wizard')}><Plus size={17}/> Create experiment</button>}/>
    :<><section className="panel result-selector"><div><label>Selected experiment</label><select value={selected.id} onChange={e=>{setSelectedId(e.target.value);setCompareId('');go('results',{id:e.target.value});}}>{completed.map(j=><option key={j.id} value={j.id}>{j.config.name||j.config.model_key} · {j.config.model_key} · {formatDate(j.created_at)}</option>)}</select></div>
      <div><label><GitCompare size={15}/> Compare with (optional)</label><select value={compareId} onChange={e=>setCompareId(e.target.value)}><option value="">Không so sánh</option>{completed.filter(j=>j.id!==selected.id).map(j=><option key={j.id} value={j.id}>{j.config.name||j.config.model_key}</option>)}</select></div></section>
      {compared&&<section className="panel compare-panel"><div className="section-heading"><h3><GitCompare size={19}/> Compare experiments</h3></div>{!comparable&&<p className="inline-warning">Hai lần chạy có dataset, target hoặc thiết lập đánh giá khác nhau. Metrics có thể không cùng tập/thang đo nên không thể kết luận model nào tốt hơn.</p>}
        <div className="table-scroll"><table><thead><tr><th>Metric</th><th>{selected.config.name}</th><th>{compared.config.name}</th></tr></thead><tbody>
          {([['Model',selected.config.model_key,compared.config.model_key],['Test MAE',formatNumber(selected.result?.test_metrics.mae,4),formatNumber(compared.result?.test_metrics.mae,4)],
          ['Test RMSE',formatNumber(selected.result?.test_metrics.rmse,4),formatNumber(compared.result?.test_metrics.rmse,4)],
          ['Test WAPE',`${formatNumber(selected.result?.test_metrics.wape_percent)}%`,`${formatNumber(compared.result?.test_metrics.wape_percent)}%`],
          ['Validation MAE',formatNumber(selected.result?.validation_metrics.mae,4),formatNumber(compared.result?.validation_metrics.mae,4)]] as const).map(row=><tr key={row[0]}><td><strong>{row[0]}</strong></td><td>{row[1]}</td><td>{row[2]}</td></tr>)}
        </tbody></table></div></section>}
      <section className="panel"><div className="section-heading"><div><h3>{selected.config.name||'Experiment results'}</h3><p>Model: {selected.config.model_key} · {formatDate(selected.created_at)}</p></div><button className="btn btn-secondary" onClick={()=>go('experiments',{id:selected.id})}><ArrowLeft size={16}/> Job details</button></div><ExperimentResults job={selected}/></section></>}</>;
}
