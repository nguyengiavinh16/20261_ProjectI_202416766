/**
 * Chức năng: HTTP client duy nhất cho toàn bộ React app.
 * Mọi request dùng relative /api để hoạt động với Vite proxy và Docker Nginx.
 * Không đặt Content-Type cho FormData; trình duyệt tự thêm multipart boundary.
 * Muốn đổi server: chỉnh cấu hình proxy ở vite.config.ts/nginx.conf.
 */
import type { Dataset, ExperimentConfig, ExperimentJob, ModelSpec } from '../types';
const BASE = '/api';

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${BASE}${url}`, init);
  if (response.status === 204) return undefined as T;
  const body: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    let message = response.status === 413
      ? 'File vượt quá giới hạn dung lượng của server (CSV tối đa 100 MB, .xlsx tối đa 20 MB).'
      : `HTTP ${response.status}`;
    if (body && typeof body === 'object' && 'detail' in body) {
      const detail = (body as {detail: unknown}).detail;
      if (typeof detail === 'string') message = detail;
      else if (Array.isArray(detail)) message = detail.map(x => x && typeof x === 'object' && 'msg' in x ? String(x.msg) : JSON.stringify(x)).join('; ');
    }
    throw new Error(message);
  }
  return body as T;
}
export const api = {
  health: () => request<{status: string}>('/health'),
  models: () => request<ModelSpec[]>('/models'),
  datasets: () => request<Dataset[]>('/datasets'),
  dataset: (id: string) => request<Dataset>(`/datasets/${encodeURIComponent(id)}`),
  deleteDataset: (id: string) => request<void>(`/datasets/${encodeURIComponent(id)}`, {method: 'DELETE'}),
  jobs: () => request<ExperimentJob[]>('/experiments'),
  job: (id: string) => request<ExperimentJob>(`/experiments/${encodeURIComponent(id)}`),
  start: (cfg: ExperimentConfig) => request<{experiment_id: string; status: string}>('/experiments', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(cfg),
  }),
  upload: async (file: File) => {
    const form = new FormData(); form.append('file', file);
    return request<Dataset>('/datasets', {method: 'POST', body: form});
  },
  download: (jobId: string, kind: string) => `${BASE}/experiments/${encodeURIComponent(jobId)}/download/${encodeURIComponent(kind)}`,
};
