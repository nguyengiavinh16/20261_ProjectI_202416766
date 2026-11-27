/**
 * RunPanel: theo dõi progress/status job và chọn experiment đã từng chạy.
 * API sử dụng polling từ App.tsx; panel chỉ trình bày, không khởi chạy model.
 */
import { Activity, CheckCircle2, Clock, XCircle } from 'lucide-react';
import type { ExperimentJob } from '../types';

export function RunPanel({ active, history, onSelect }: {
  active: ExperimentJob | null;
  history: ExperimentJob[];
  onSelect: (id: string) => void;
}) {
  return <section className="panel">
    <div className="section-title"><span className="step">03</span><h2>Quản lý thí nghiệm</h2><Activity size={18}/></div>
    {active ? <div className="job-status">
      <div className="status-line">
        {active.status === 'completed' ? <CheckCircle2 color="#059669"/> : active.status === 'failed' ? <XCircle color="#dc2626"/> : <Clock color="#6366f1"/>}
        <strong>Trạng thái: {active.status}</strong><span className="pill mono">{active.id.slice(0, 10)}</span>
      </div>
      <p>{active.message}</p><div className="progress-track" role="progressbar" aria-valuenow={active.progress} aria-valuemin={0} aria-valuemax={100}>
        <div style={{width: `${active.progress}%`}}/></div>
      {active.error && <p className="error">{active.error}</p>}
    </div> : <p className="helper">Chưa có thí nghiệm đang chọn. Chọn dataset và cấu hình rồi nhấn Chạy.</p>}
    {history.length > 0 && <><h3>Thí nghiệm gần đây</h3><div className="history-list">{history.slice(0, 12).map(job => <button type="button" className="history-row"
      aria-current={active?.id === job.id ? 'true' : undefined} key={job.id} onClick={() => onSelect(job.id)}>
      <span>{job.config.model_key || 'model'} <small>· {job.id.slice(0, 8)}</small></span>
      <span className={`status ${job.status}`}>{job.status}</span></button>)}</div></>}
  </section>;
}
