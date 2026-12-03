/**
 * Chức năng: xem thống kê cột (dtype, null), preview 12 dòng từ dataset metadata.
 * Chỉ xem dữ liệu đã upload. Không xử lý mất dữ liệu hoặc fit scaler trong UI.
 */
import { Database, Table2 } from 'lucide-react';
import type { Dataset } from '../../types';
import { formatNumber } from '../../components/ui/Shared';
export function DatasetDetails({dataset}: {dataset:Dataset}) {
  const totalMissing=dataset.columns.reduce((n,c)=>n+c.missing,0);
  return <div className="dataset-details"><div className="stat-strip">
      <span><Database size={16}/> {formatNumber(dataset.rows,0)} dòng</span>
      <span><Table2 size={16}/> {dataset.columns.length} cột</span>
      <span className={totalMissing?'warning-text':''}>{formatNumber(totalMissing,0)} giá trị thiếu</span>
    </div><div className="block-section"><div className="section-heading"><h3>Data Preview</h3><small>12 dòng đầu · cuộn ngang để xem các cột</small></div>
      <div className="table-scroll"><table><thead><tr>{dataset.columns.map(c=><th key={c.name}>{c.name}</th>)}</tr></thead><tbody>
        {dataset.preview.map((row,i)=><tr key={i}>{dataset.columns.map(c=><td key={c.name} title={String(row[c.name]??'')}>{row[c.name]===null?<span className="null-value">null</span>:String(row[c.name]??'—')}</td>)}</tr>)}
      </tbody></table></div></div><div className="block-section"><div className="section-heading"><h3>Column profile</h3><small>Thống kê toàn bộ dataset</small></div>
      <div className="table-scroll"><table><thead><tr><th>Column</th><th>Data type</th><th>Missing</th><th>Missing %</th><th>Examples</th></tr></thead><tbody>
        {dataset.columns.map(c=><tr key={c.name}><td><strong>{c.name}</strong></td><td>{c.dtype}</td><td>{formatNumber(c.missing,0)}</td><td>{formatNumber(c.missing/dataset.rows*100)}%</td><td>{c.examples.slice(0,3).join(' · ')||'—'}</td></tr>)}
      </tbody></table></div></div></div>;
}
