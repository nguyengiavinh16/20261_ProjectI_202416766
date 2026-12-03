/**
 * Chức năng: thông tin hệ thống, kết nối API, theme lưu localStorage,
 * lựa chọn nhịp polling và link hướng dẫn. Không đưa bí mật/API key vào web.
 * Các thiết lập hiển thị được lưu riêng từng trình duyệt.
 */
import { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, Monitor, Moon, RefreshCw, Sun, Wifi, WifiOff } from 'lucide-react';
import { useStudio } from '../app/StudioContext';
import { PageHeader } from '../components/ui/Shared';
export function SettingsPage(){
  const {connected,refresh}=useStudio();
  const [theme,setTheme]=useState(localStorage.getItem('ml-studio:theme')||'light');
  const [interval,setIntervalMs]=useState(localStorage.getItem('ml-studio:poll-ms')||'2500');
  useEffect(()=>{document.documentElement.dataset.theme=theme;localStorage.setItem('ml-studio:theme',theme);},[theme]);
  function changePoll(value:string){setIntervalMs(value);localStorage.setItem('ml-studio:poll-ms',value);window.dispatchEvent(new Event('mlstudio-settings'));}
  return <><PageHeader eyebrow="WORKSPACE / PREFERENCES" title="Settings" description="Tùy chỉnh cách hiển thị và kiểm tra tình trạng kết nối hệ thống."/>
    <div className="settings-grid"><section className="panel"><div className="section-heading"><h3>Appearance</h3><Monitor size={18}/></div><p className="muted">Thiết lập được lưu trên trình duyệt hiện tại.</p><div className="setting-field"><label>Color theme</label><div className="segmented">
      <button className={theme==='light'?'active':''} onClick={()=>setTheme('light')}><Sun size={16}/> Light</button><button className={theme==='dark'?'active':''} onClick={()=>setTheme('dark')}><Moon size={16}/> Dark</button></div></div>
      <div className="setting-field"><label>Job refresh interval</label><select value={interval} onChange={e=>changePoll(e.target.value)}><option value="1500">1.5 seconds</option><option value="2500">2.5 seconds</option><option value="5000">5 seconds</option></select><small>Khoảng cách làm mới trạng thái experiment đang chạy.</small></div></section>
      <section className="panel"><div className="section-heading"><h3>Backend connection</h3>{connected?<Wifi size={18}/>:<WifiOff size={18}/>}</div><div className={`connection-card ${connected?'healthy':'unhealthy'}`}>{connected?<CheckCircle2 size={20}/>:<WifiOff size={20}/>}<div><strong>{connected?'API connected':'API disconnected'}</strong><small>FastAPI · /api · proxy tới localhost:8000 khi dev</small></div></div>
        <button className="btn btn-secondary" onClick={()=>void refresh()}><RefreshCw size={16}/> Recheck connection</button><div className="setting-info"><strong>Architecture</strong><p>React + TypeScript / FastAPI / Python Model Registry / SQLite / Docker Compose.</p></div></section>
      <section className="panel"><div className="section-heading"><h3>Documentation</h3><BookOpen size={18}/></div><p className="muted">Các tài liệu nằm trong thư mục <code>docs/</code> của source code.</p>
        <div className="doc-links"><a href="http://127.0.0.1:8000/docs" target="_blank" rel="noreferrer"><ExternalLink size={16}/> FastAPI Swagger (local)</a><div>docs/ADD_MODEL.md — Thêm model và tham số</div><div>docs/MIGRATE_OLD_REPO.md — Chuyển repo cũ</div><div>docs/APP_WALKTHROUGH.md — Hướng dẫn sử dụng giao diện</div></div></section>
      <section className="panel"><div className="section-heading"><h3>Deployment notes</h3></div><p className="muted">Phiên bản này ưu tiên local/đồ án. Không đưa API ra Internet nếu chưa bổ sung xác thực, phân quyền, hàng đợi tác vụ và giới hạn tài nguyên.</p><p className="info-note">Chỉnh model/parameter tại Python Model Registry hoặc YAML, không phải màn Settings này.</p></section></div></>;
}
