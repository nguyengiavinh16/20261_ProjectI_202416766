/**
 * Chức năng: bảng lịch sử experiment tìm kiếm/lọc theo status, trang chi tiết,
 * theo dõi tiến độ thật, tải kết quả, clone cấu hình vào wizard.
 * Lịch sử lưu ở SQLite backend; điều hướng qua #/experiments/<id>.
 */
import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ClipboardCopy, FlaskConical, Plus, Search } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import { EmptyState, formatDate, formatNumber, PageHeader, StatusBadge, shortId } from '../components/ui/Shared';
import { ProgressPanel } from '../features/experiments/ProgressPanel';
import type { ExperimentJob, JobStatus } from '../types';
export function ExperimentsPage({id}: {id?:string}) {
  const {jobs}=useStudio();const [search,setSearch]=useState('');const [status,setStatus]=useState<JobStatus|'all'>('all');
  const found=jobs.find(j=>j.id===id);
  const filtered=useMemo(()=>jobs.filter(j=>(status==='all'||j.status===status)&&
    `${j.config.name??''} ${j.config.model_key} ${j.id}`.toLowerCase().includes(search.toLowerCase())),[jobs,search,status]);
  return <><PageHeader eyebrow="WORKSPACE / EXPERIMENTS" title={id?'Experiment details':'Experiments'} description={id?'Theo dõi job và tái sử dụng cấu hình đã chạy.':'Theo dõi tất cả thí nghiệm, kiểm tra trạng thái và so sánh các kết quả.'}
    action={<button className="btn btn-primary" onClick={()=>go('wizard')}><Plus size={17}/> New experiment</button>}/>
    {id?<>{!found?<EmptyState title="Không tìm thấy experiment" description="Job không còn trong danh sách trả về hoặc chưa tải xong." action={<button className="btn btn-secondary" onClick={()=>go('experiments')}>Back to list</button>}/>
      :<><button className="back-link" onClick={()=>go('experiments')}><ArrowLeft size={16}/> Back to experiments</button><div className="panel experiment-detail"><div className="experiment-detail-head"><div><h2>{found.config.name||'Untitled experiment'}</h2><p>Created {formatDate(found.created_at)} · ID {found.id}</p></div><StatusBadge status={found.status}/></div>
      <div className="detail-actions"><button className="btn btn-secondary" onClick={()=>go('wizard',{clone:found.id})}><ClipboardCopy size={16}/> Clone configuration</button>{found.status==='completed'&&<button className="btn btn-primary" onClick={()=>go('results',{id:found.id})}>View results <ArrowRight size={16}/></button>}</div>
      <ProgressPanel job={found}/><div className="block-section"><div className="section-heading"><h3>Experiment configuration</h3></div><div className="config-review-grid">
        {([['Dataset ID',found.config.dataset_id.slice(0,12)],['Task',found.config.task],['Model',found.config.model_key],['Target',found.config.target_column],
        ['Features',found.config.feature_columns.join(', ')||'Target history only'],['Hyperparameter Search',found.config.hyperparameter_search.enabled?'Enabled':'Disabled'],
        ['Inventory',found.config.inventory.enabled?'Enabled':'Disabled']] as const).map(([label,value])=><div key={label}><small>{label}</small><strong>{value}</strong></div>)}
      </div><details><summary>Full JSON config</summary><pre className="code-block">{JSON.stringify(found.config,null,2)}</pre></details></div></div></>}</>
    :<div className="panel"><div className="list-toolbar"><label className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Tìm theo tên, model hoặc ID"/></label><select value={status} onChange={e=>setStatus(e.target.value as JobStatus|'all')} aria-label="Lọc trạng thái"><option value="all">All statuses</option><option value="completed">Completed</option><option value="running">Running</option><option value="queued">Queued</option><option value="failed">Failed</option></select></div>
    {filtered.length?<div className="table-scroll"><table><thead><tr><th>Experiment</th><th>Model</th><th>Status</th><th>Progress</th><th>Test MAE</th><th>Created</th><th></th></tr></thead><tbody>
      {filtered.map(job=><ExperimentRow job={job} key={job.id}/>)}</tbody></table></div>:<EmptyState title="Không có thí nghiệm phù hợp" description="Thử thay bộ lọc hoặc tạo thí nghiệm mới." icon={<FlaskConical size={24}/>} action={<button className="btn btn-secondary" onClick={()=>go('wizard')}>Create experiment</button>}/>}</div>}</>;
}
function ExperimentRow({job}: {job:ExperimentJob}) {return <tr className="table-click" onClick={()=>go('experiments',{id:job.id})}><td><strong>{job.config.name||'Untitled experiment'}</strong><small className="block-muted">#{shortId(job.id)}</small></td><td>{job.config.model_key}</td><td><StatusBadge status={job.status}/></td><td><div className="tiny-progress"><i style={{width:`${job.progress}%`}}/></div><small>{job.progress}%</small></td><td>{formatNumber(job.result?.test_metrics.mae,3)}</td><td>{formatDate(job.created_at)}</td><td><ArrowRight size={16}/></td></tr>}
