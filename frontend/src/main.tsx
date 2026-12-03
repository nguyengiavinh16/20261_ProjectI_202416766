/**
 * Chức năng: mount React ở #root, nạp CSS toàn ứng dụng.
 * Chỉnh global providers hoặc theme initialization tại đây khi cần mở rộng.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './styles/app.css';
try {document.documentElement.dataset.theme=localStorage.getItem('ml-studio:theme')||'light';}catch{/* Storage may be disabled. */}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
