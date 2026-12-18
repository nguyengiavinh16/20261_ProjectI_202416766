/**
 * Chức năng: các thành phần UI tái sử dụng: nhãn trạng thái, tiêu đề trang,
 * empty state, ô số liệu và nút điều hướng. Sửa style tại styles/app.css.
 * Không chứa business logic của dự báo, không gọi API.
 */
import type { ReactNode } from 'react';
import { ArrowRight, Inbox } from 'lucide-react';
import type { JobStatus } from '../../types';
export function PageHeader({eyebrow,title,description,action}: {eyebrow?:string;title:string;description?:string;action?:ReactNode}) {
  return <header className="page-header"><div><p className="eyebrow">{eyebrow??'ML STUDIO'}</p><h1>{title}</h1>{description&&<p className="page-desc">{description}</p>}</div>{action&&<div className="page-action">{action}</div>}</header>;
}
export function StatusBadge({status}: {status:JobStatus}) {
  const labels:Record<JobStatus,string>={queued:'Đang chờ',running:'Đang chạy',completed:'Hoàn thành',failed:'Thất bại'};
  return <span className={`status-badge ${status}`}><span className="status-dot"/>{labels[status]}</span>;
}
export function EmptyState({title,description,action,icon}: {title:string;description:string;action?:ReactNode;icon?:ReactNode}) {
  return <div className="empty-state"><div className="empty-icon">{icon??<Inbox size={24}/>}</div><h3>{title}</h3><p>{description}</p>{action}</div>;
}
export function MetricCard({label,value,subtitle,icon}: {label:string;value:string|number;subtitle?:string;icon?:ReactNode}) {
  return <div className="metric-card"><div className="metric-card-top"><span>{label}</span>{icon&&<span className="metric-card-icon">{icon}</span>}</div><strong>{value}</strong>{subtitle&&<small>{subtitle}</small>}</div>;
}
export function NavButton({children,onClick,variant='primary',disabled=false}: {children:ReactNode;onClick:()=>void;variant?:'primary'|'secondary'|'quiet';disabled?:boolean}) {
  return <button type="button" className={`btn btn-${variant}`} onClick={onClick} disabled={disabled}>{children}{variant==='primary'&&<ArrowRight size={16}/>}</button>;
}
export function formatNumber(value: number|null|undefined, digits=2):string {
  return value==null||!Number.isFinite(value)?'—':value.toLocaleString('en-US',{maximumFractionDigits:digits});
}
export function formatDate(value:string):string {
  const date=new Date(value);return Number.isNaN(date.getTime())?'—':date.toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'});
}
export function shortId(id:string) {return id.slice(0,8);}
