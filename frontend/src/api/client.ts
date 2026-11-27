/**
 * HTTP Client duy nhất của React.
 * Chức năng: gửi JSON/config, upload multipart, lấy models/datasets/jobs.
 * Chỉ đổi API_BASE tại đây nếu backend thay domain hoặc prefix.
 * Local: Vite proxy /api -> localhost:8000; Docker: Nginx proxy /api -> backend.
 */
import type { Dataset, ExperimentConfig, ExperimentJob, ModelSpec } from '../types';

const API_BASE = '/api';

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const raw = (body as { detail?: unknown }).detail;
    let message = `HTTP ${response.status}`;
    if (typeof raw === 'string') message = raw;
    else if (Array.isArray(raw)) message = raw.map((e) => (e && typeof e === 'object' && 'msg' in e ? String(e.msg) : String(e))).join('; ');
    throw new Error(message);
  }
  return body as T;
}

export const getModels = () => request<ModelSpec[]>('/models');
export const getDatasets = () => request<Dataset[]>('/datasets');
export const getDataset = (id: string) => request<Dataset>(`/datasets/${id}`);
export const getJobs = () => request<ExperimentJob[]>('/experiments');
export const getJob = (id: string) => request<ExperimentJob>(`/experiments/${id}`);

export async function uploadDataset(file: File): Promise<Dataset> {
  const body = new FormData();
  body.append('file', file);
  // Không đặt Content-Type ở đây: browser phải thêm multipart boundary.
  return request<Dataset>('/datasets', { method: 'POST', body });
}

export const createExperiment = (config: ExperimentConfig) =>
  request<{ experiment_id: string; status: string }>('/experiments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });

export function artifactUrl(jobId: string, kind: string): string {
  const safe = encodeURIComponent(kind);
  return `${API_BASE}/experiments/${encodeURIComponent(jobId)}/download/${safe}`;
}
