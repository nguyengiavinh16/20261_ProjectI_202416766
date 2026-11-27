/**
 * Cấu hình Vite cho React/TypeScript dev server.
 * Proxy tất cả /api tới FastAPI để tránh CORS và giữ URL frontend thống nhất.
 * Có thể đổi target host/port khi backend chuyển môi trường.
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:8000' } },
});
