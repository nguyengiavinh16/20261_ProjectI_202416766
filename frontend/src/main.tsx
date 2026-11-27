/**
 * Entry point React: gắn <App/> vào div#root trong index.html.
 * StrictMode giúp phát hiện side effects ở môi trường phát triển.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
