/**
 * Root component: phối hợp các module UI, không chứa thuật toán ML.
 * Khi mở app: tải danh sách datasets/models/jobs. Khi chạy: POST experiment,
 * poll job ID mỗi 1.5 giây, hiển thị ResultPanel nếu completed.
 * Muốn thay model Python không phải sửa file này; chỉ cần registry trả spec mới.
 */
import { useCallback, useEffect, useState } from 'react';
import { BrainCircuit, Github, Layers3 } from 'lucide-react';
import { createExperiment, getDatasets, getJob, getJobs, getModels } from './api/client';
import { DatasetPanel } from './components/DatasetPanel';
import { ExperimentForm } from './components/ExperimentForm';
import { ResultPanel } from './components/ResultPanel';
import { RunPanel } from './components/RunPanel';
import type { Dataset, ExperimentConfig, ExperimentJob, ModelSpec } from './types';

export default function App() {
  const [models, setModels] = useState<ModelSpec[]>([]);
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [selected, setSelected] = useState<Dataset | null>(null);
  const [jobs, setJobs] = useState<ExperimentJob[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [active, setActive] = useState<ExperimentJob | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    const [loadedModels, loadedData, loadedJobs] = await Promise.all([getModels(), getDatasets(), getJobs()]);
    setModels(loadedModels);
    setDatasets(loadedData);
    setJobs(loadedJobs);
    setSelected(current => current ?? loadedData[0] ?? null);
    setActiveId(current => current ?? loadedJobs[0]?.id ?? null);
  }, []);
  useEffect(() => { void refresh().catch(e => setError(e instanceof Error ? e.message : String(e))); }, [refresh]);
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    async function poll() {
      try {
        const current = await getJob(activeId!);
        if (cancelled) return;
        setActive(current);
        setJobs(previous => [current, ...previous.filter(x => x.id !== current.id)]);
      } catch (e) { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); }
    }
    void poll();
    const handle = window.setInterval(() => { void poll(); }, 1500);
    return () => { cancelled = true; window.clearInterval(handle); };
  }, [activeId]);
  async function run(cfg: ExperimentConfig) {
    setBusy(true);
    setError('');
    try {
      const response = await createExperiment(cfg);
      setActiveId(response.experiment_id);
      setActive(null);
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); throw e; }
    finally { setBusy(false); }
  }
  function uploaded(dataset: Dataset) {
    setDatasets(previous => [dataset, ...previous.filter(x => x.id !== dataset.id)]);
    setSelected(dataset);
  }
  return <div className="app-root">
    <header className="topbar"><div className="container topbar-inner">
      <div className="brand-mark"><BrainCircuit size={24}/></div>
      <div className="brand"><strong>ML Studio</strong><small>Configurable Forecast & Inventory Lab</small></div>
      <div className="topbar-right"><span className="pill">Python + FastAPI</span><span className="pill">React + TypeScript</span><Github size={18}/></div>
    </div></header>
    <main className="container">
      <div className="intro"><div><p className="eyebrow"><Layers3 size={15}/> Dữ liệu linh hoạt · Model cấu hình được · Tối ưu tùy chọn</p>
        <h1>Đưa mô hình của bạn thành một phòng thí nghiệm ML</h1>
        <p>Upload dữ liệu của chính bạn, thay model/siêu tham số, bật hoặc tắt tối ưu tìm kiếm và tối ưu tồn kho. Theo dõi job và tải kết quả.</p>
      </div><span className="version">Developer MVP · local-first</span></div>
      {error && <div className="alert error">Lỗi kết nối/API: {error}<button type="button" className="link-button" onClick={() => { setError(''); void refresh(); }}>Thử lại</button></div>}
      <div className="workspace"><div className="main-column">
        <DatasetPanel datasets={datasets} selected={selected} onUploaded={uploaded} onSelect={setSelected}/>
        <ExperimentForm dataset={selected} models={models} onRun={run} busy={busy}/>
      </div><div className="side-column"><RunPanel active={active} history={jobs} onSelect={setActiveId}/>
        <aside className="note panel"><h3>Thiết kế dễ thay model</h3><p>Không có tên Sales, Store hay LSTM hard-code ở API pipeline chung. Tham số mới khai báo tại Python Model Registry được trả về UI tự động.</p>
          <p><strong>Lưu ý:</strong> Tối ưu tìm hyperparameters và tối ưu tồn kho là <em>hai chức năng khác nhau</em>.</p></aside>
      </div></div>
      {active?.status === 'completed' && active.result && <ResultPanel job={active}/>}
    </main>
    <footer className="container footer">Internal learning MVP. Không mở Internet khi chưa có authentication, quota và sandbox cho dữ liệu người dùng.</footer>
  </div>;
}
