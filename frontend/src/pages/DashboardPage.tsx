/**
 * Chức năng: Overview hiển thị số liệu thật từ dữ liệu/job đã lưu trong backend.
 * Card + hoạt động gần đây + shortcut tạo experiment; không dùng KPI giả lập.
 */
import { ArrowRight, BarChart3, BrainCircuit, Database, FlaskConical, Plus, Sparkles } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import { EmptyState, formatDate, formatNumber, MetricCard, PageHeader, StatusBadge } from '../components/ui/Shared';
export function DashboardPage(){
  const {datasets,models,jobs}=useStudio();
  const completed=jobs.filter(j=>j.status==='completed');
  const running=jobs.filter(j=>j.status==='running'||j.status==='queued');
  return <><PageHeader eyebrow="WORKSPACE / OVERVIEW" title="Good to see you." description="Quản lý toàn bộ vòng đời dự báo, từ dữ liệu đến kết quả tối ưu hóa." action={<button className="btn btn-primary" onClick={()=>go('wizard')}><Plus size={18}/> New Experiment</button>}/>
    <div className="hero-banner"><div><span className="hero-eyebrow"><Sparkles size={15}/> GET STARTED</span><h2>Turn your data into actionable forecasts.</h2><p>Tạo một thí nghiệm mới với quy trình từng bước. Bạn kiểm soát dataset, model, siêu tham số và hai loại tối ưu hóa.</p><button className="btn btn-white" onClick={()=>go('wizard')}>Create experiment <ArrowRight size={16}/></button></div><div className="hero-shape"><BrainCircuit size={104} strokeWidth={1.1}/></div></div>
    <div className="stats-grid"><MetricCard label="Datasets" value={datasets.length} subtitle="Đã upload" icon={<Database size={19}/>}/><MetricCard label="Available models" value={models.length} subtitle="Đăng ký tại Python" icon={<BrainCircuit size={19}/>}/>
      <MetricCard label="Experiments" value={jobs.length} subtitle="Lưu trong SQLite" icon={<FlaskConical size={19}/>}/><MetricCard label="Completed" value={completed.length} subtitle={`${running.length} đang chạy/chờ`} icon={<BarChart3 size={19}/>}/></div>
    <div className="dashboard-grid"><section className="panel"><div className="section-heading"><div><h3>Recent experiments</h3><p>Những lần chạy gần đây nhất</p></div><button className="text-link" onClick={()=>go('experiments')}>View all <ArrowRight size={14}/></button></div>
      {jobs.length?<div className="table-scroll"><table><thead><tr><th>Experiment</th><th>Model</th><th>Status</th><th>Test MAE</th><th>Created</th></tr></thead><tbody>
        {jobs.slice(0,6).map(job=><tr key={job.id} className="table-click" onClick={()=>go('experiments',{id:job.id})}>
          <td><strong>{job.config.name||'Untitled experiment'}</strong></td><td>{job.config.model_key}</td><td><StatusBadge status={job.status}/></td><td>{formatNumber(job.result?.test_metrics.mae,3)}</td><td>{formatDate(job.created_at)}</td></tr>)}
      </tbody></table></div>:<EmptyState title="Chưa có thí nghiệm" description="Tạo experiment đầu tiên để thấy tiến độ và kết quả ở đây." action={<button className="btn btn-secondary" onClick={()=>go('wizard')}>Create experiment</button>}/>}</section>
      <section className="panel"><div className="section-heading"><div><h3>Recent datasets</h3><p>Các nguồn dữ liệu có sẵn</p></div><button className="text-link" onClick={()=>go('datasets')}>View all <ArrowRight size={14}/></button></div>
        {datasets.length?<div className="recent-datasets">{datasets.slice(0,5).map(ds=><button className="recent-dataset" onClick={()=>go('datasets',{id:ds.id})} key={ds.id}><span className="recent-dataset-icon"><Database size={18}/></span><span><strong>{ds.name}</strong><small>{formatNumber(ds.rows,0)} rows · {ds.columns.length} columns</small></span><ArrowRight size={15}/></button>)}</div>
        :<EmptyState title="Chưa upload dữ liệu" description="Tải CSV hoặc Excel lên trước khi chạy mô hình." action={<button className="btn btn-secondary" onClick={()=>go('datasets')}>Upload dataset</button>}/>}</section></div></>;
}
