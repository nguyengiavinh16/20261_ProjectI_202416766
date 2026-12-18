/**
 * Chức năng: nạp và quản lý trạng thái datasets/models/experiments cho toàn app.
 * Poll job đang chạy sau mỗi 2.5 giây, đồng bộ khi đổi trang, không fake dữ liệu.
 * UI chỉ gọi các hàm trong context, mọi HTTP request đi qua services/api.ts.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api } from '../services/api';
import type { Dataset, ExperimentConfig, ExperimentJob, ModelSpec } from '../types';
type StudioState = {
  datasets: Dataset[]; models: ModelSpec[]; jobs: ExperimentJob[]; loading: boolean;
  connected: boolean; error: string; clearError: () => void; refresh: () => Promise<void>;
  upload: (file: File) => Promise<Dataset>; removeDataset: (id: string) => Promise<void>;
  run: (cfg: ExperimentConfig) => Promise<string>;
  refreshJob: (id: string) => Promise<ExperimentJob>;
};
const Context = createContext<StudioState | null>(null);
const errorText = (err: unknown) => err instanceof Error ? err.message : String(err);
export function StudioProvider({children}: {children: ReactNode}) {
  const [datasets,setDatasets] = useState<Dataset[]>([]);
  const [models,setModels] = useState<ModelSpec[]>([]);
  const [jobs,setJobs] = useState<ExperimentJob[]>([]);
  const [loading,setLoading] = useState(true);
  const [pollMs,setPollMs] = useState(()=>Number(localStorage.getItem('ml-studio:poll-ms'))||2500);
  const [connected,setConnected] = useState(false);
  const [error,setError] = useState('');
  const updateJob = useCallback((job: ExperimentJob) => {
    setJobs(old => [job, ...old.filter(j => j.id !== job.id)].sort((a,b) => b.created_at.localeCompare(a.created_at)));
  },[]);
  const refresh = useCallback(async () => {
    try {
      const [ds,ms,js] = await Promise.all([api.datasets(),api.models(),api.jobs()]);
      setDatasets(ds);setModels(ms);setJobs(js);setConnected(true);setError('');
    } catch (e) {setConnected(false);setError(`Không kết nối được API: ${errorText(e)}. Hãy chạy FastAPI tại cổng 8000.`);}
    finally {setLoading(false);}
  },[]);
  useEffect(() => {void refresh();},[refresh]);
  useEffect(() => {const settings=()=>setPollMs(Number(localStorage.getItem('ml-studio:poll-ms'))||2500);
    window.addEventListener('mlstudio-settings',settings);return ()=>window.removeEventListener('mlstudio-settings',settings);},[]);
  useEffect(() => {
    const active = jobs.filter(j=>j.status==='queued'||j.status==='running');
    if (!active.length) return;
    const interval = window.setInterval(() => {
      void Promise.all(active.map(j=>api.job(j.id).then(updateJob).catch(()=>undefined)));
    },pollMs);
    return () => window.clearInterval(interval);
  },[jobs,updateJob,pollMs]);
  async function upload(file: File) {
    const ds = await api.upload(file);setDatasets(old=>[ds,...old]);return ds;
  }
  async function removeDataset(id: string) {
    await api.deleteDataset(id);setDatasets(old=>old.filter(d=>d.id!==id));
  }
  async function run(cfg: ExperimentConfig) {
    const {experiment_id:id}=await api.start(cfg);
    const job=await api.job(id);updateJob(job);return id;
  }
  async function refreshJob(id: string) {const job=await api.job(id);updateJob(job);return job;}
  return <Context.Provider value={{datasets,models,jobs,loading,connected,error,clearError:()=>setError(''),refresh,upload,removeDataset,run,refreshJob}}>{children}</Context.Provider>;
}
export function useStudio(): StudioState {
  const state=useContext(Context);if(!state)throw new Error('useStudio must be used inside StudioProvider');return state;
}
