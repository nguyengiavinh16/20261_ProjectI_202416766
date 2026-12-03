/**
 * Chức năng: trình bày tiến độ và trạng thái experiment bằng dữ liệu API thật.
 * Chỉ poll ở StudioContext, không fake % hay mô phỏng quá trình huấn luyện.
 */
import { AlertTriangle, CheckCircle2, LoaderCircle } from 'lucide-react';
import type { ExperimentJob } from '../../types';
import { StatusBadge } from '../../components/ui/Shared';
export function ProgressPanel({job}: {job:ExperimentJob}) {
  return <div className="progress-panel"><div className="progress-panel-title"><div>{job.status==='completed'?<CheckCircle2 className="success-icon"/>:job.status==='failed'?<AlertTriangle className="error-icon"/>:<LoaderCircle className="spin"/>}<strong>{job.config.name||'Experiment'}</strong></div><StatusBadge status={job.status}/></div>
    <p>{job.message}</p><div className="progress-track" role="progressbar" aria-valuenow={job.progress} aria-valuemin={0} aria-valuemax={100}><span style={{width:`${job.progress}%`}}/></div>
    <div className="progress-meta"><span>{job.progress}%</span><code>{job.id.slice(0,12)}</code></div>{job.error&&<p className="inline-error">{job.error}</p>}
  </div>;
}
