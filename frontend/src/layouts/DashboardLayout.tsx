/**
 * Chức năng: layout tổng thể sidebar + topbar + content + mobile navigation.
 * Các trang nhận route từ router hash; sidebar nhất quán cho mọi trang.
 * Điều chỉnh menu hoặc brand ở đây, không ảnh hưởng pipeline Python.
 */
import { useState, type ReactNode } from 'react';
import { Activity, BarChart3, BrainCircuit, Database, FlaskConical, LayoutDashboard, Menu, Plus, Settings, X, ChevronRight } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import type { PageKey, Route } from '../types';
const menu: {page:PageKey; label:string; icon: typeof Activity}[] = [
  {page:'dashboard',label:'Overview',icon:LayoutDashboard},
  {page:'datasets',label:'Datasets',icon:Database},
  {page:'models',label:'Models',icon:BrainCircuit},
  {page:'experiments',label:'Experiments',icon:FlaskConical},
  {page:'results',label:'Results',icon:BarChart3},
  {page:'settings',label:'Settings',icon:Settings},
];
export function DashboardLayout({route,children}: {route:Route;children:ReactNode}) {
  const [open,setOpen] = useState(false);
  const {connected,jobs} = useStudio();
  const running=jobs.filter(j=>j.status==='running'||j.status==='queued').length;
  function navigate(page:PageKey) {setOpen(false);go(page);}
  return <div className="shell">
    {open&&<button className="mobile-overlay" aria-label="Đóng menu" onClick={()=>setOpen(false)}/>}
    <aside className={`sidebar ${open?'sidebar-open':''}`}>
      <div className="sidebar-brand"><div className="brand-icon"><BrainCircuit size={24}/></div><div><strong>ML Studio</strong><small>Forecasting Workspace</small></div><button aria-label="Đóng menu" className="mobile-close" onClick={()=>setOpen(false)}><X size={19}/></button></div>
      <p className="nav-label">WORKSPACE</p>
      <nav aria-label="Điều hướng chính">
        {menu.map(item=><button key={item.page} className={`nav-link ${route.page===item.page?'active':''}`} onClick={()=>navigate(item.page)}><item.icon size={18}/><span>{item.label}</span>{item.page==='experiments'&&running>0&&<span className="nav-count">{running}</span>}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="sidebar-info"><span className="sidebar-info-icon"><Activity size={17}/></span><div><strong>Local Workspace</strong><small>{connected?'API đã kết nối':'Chưa kết nối API'}</small></div></div><p>React + TypeScript<br/>Python + FastAPI</p></div>
    </aside>
    <div className="main-area"><header className="topbar"><div className="topbar-left"><button className="menu-toggle" aria-label="Mở menu" onClick={()=>setOpen(true)}><Menu size={21}/></button><span className="topbar-breadcrumb">Workspace</span><ChevronRight size={14}/><strong>{route.page==='wizard'?'New Experiment':menu.find(x=>x.page===route.page)?.label??'Overview'}</strong></div><div className="topbar-actions"><span className={`connection-indicator ${connected?'online':'offline'}`}><span/>{connected?'Backend online':'Backend offline'}</span><button className="btn btn-primary top-create" onClick={()=>navigate('wizard')}><Plus size={17}/> New Experiment</button></div></header>
      <main className="content" id="main-content">{children}</main><footer className="app-footer">ML Studio · Local-first research platform · Results depend on your uploaded data</footer>
    </div>
  </div>;
}
