/**
 * DatasetPanel: upload CSV/XLSX, chọn file đã tải trước, xem cột và preview.
 * Không xử lý ML hoặc chuyển đổi số liệu trên browser; backend giữ dữ liệu gốc.
 * Muốn thêm định dạng mới: mở rộng backend/app/data_store.py trước khi sửa UI.
 */
import { useRef, useState } from 'react';
import { Database, FileSpreadsheet, UploadCloud } from 'lucide-react';
import { uploadDataset } from '../api/client';
import type { Dataset } from '../types';

type Props = {
  datasets: Dataset[];
  selected: Dataset | null;
  onUploaded: (dataset: Dataset) => void;
  onSelect: (dataset: Dataset | null) => void;
};

export function DatasetPanel({ datasets, selected, onUploaded, onSelect }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      onUploaded(await uploadDataset(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }
  return (
    <section className="panel">
      <div className="section-title"><span className="step">01</span><h2>Chọn dataset</h2><Database size={18} /></div>
      <p className="helper">CSV/XLSX, tối đa 20 MB mặc định. Không cố định Rossmann; mỗi thí nghiệm dùng một dataset_id.</p>
      <div className="dataset-actions">
        <button type="button" className="btn accent" onClick={() => inputRef.current?.click()} disabled={busy}>
          <UploadCloud size={17} /> {busy ? 'Đang kiểm tra file…' : 'Tải dataset mới'}
        </button>
        <input aria-label="Chọn dataset CSV hoặc Excel" ref={inputRef} type="file" accept=".csv,.xlsx" hidden onChange={(e) => void upload(e.target.files?.[0])} />
        <select aria-label="Chọn dataset đã upload" value={selected?.id ?? ''}
          onChange={(e) => onSelect(datasets.find(d => d.id === e.target.value) ?? null)}>
          <option value="">Chọn dataset đã tải…</option>
          {datasets.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.rows.toLocaleString()} dòng</option>)}
        </select>
      </div>
      {error && <p className="error">{error}</p>}
      {selected && <>
        <div className="dataset-summary"><FileSpreadsheet size={18}/><strong>{selected.name}</strong>
          <span className="pill">{selected.rows.toLocaleString()} dòng</span><span className="pill">{selected.columns.length} cột</span></div>
        <div className="data-table-container"><table><thead><tr>{selected.columns.slice(0, 10).map(c => <th key={c.name}>{c.name}</th>)}</tr></thead>
          <tbody>{selected.preview.slice(0, 6).map((row, i) => <tr key={i}>{selected.columns.slice(0, 10).map(c => <td key={c.name}>{String(row[c.name] ?? '—')}</td>)}</tr>)}</tbody></table></div>
        <details><summary>Thống kê cột và giá trị thiếu</summary>
          <div className="data-table-container"><table><thead><tr><th>Cột</th><th>Kiểu dữ liệu</th><th>Thiếu</th><th>Ví dụ</th></tr></thead>
            <tbody>{selected.columns.map(c => <tr key={c.name}><td>{c.name}</td><td>{c.dtype}</td><td>{c.missing}</td><td>{c.examples.slice(0, 2).join(', ')}</td></tr>)}</tbody>
          </table></div>
        </details>
      </>}
    </section>
  );
}
