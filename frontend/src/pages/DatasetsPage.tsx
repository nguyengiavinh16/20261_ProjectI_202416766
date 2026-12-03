/**
 * Chức năng: quản lý danh sách dataset, upload kéo-thả, preview/cột/nulls,
 * sử dụng dataset cho wizard và xóa dataset chưa được experiment tham chiếu.
 * Không sửa/xóa dataset đã dùng để giữ khả năng tái lập nghiên cứu.
 */
import { useState } from 'react';
import { Database, FileSpreadsheet, Plus, Trash2, WandSparkles } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import { EmptyState, PageHeader, formatNumber } from '../components/ui/Shared';
import { UploadZone } from '../features/datasets/UploadZone';
import { DatasetDetails } from '../features/datasets/DatasetDetails';
export function DatasetsPage(){
  const {datasets,jobs,removeDataset}=useStudio();
  const [id,setId]=useState('');const [error,setError]=useState('');
  const selected=datasets.find(d=>d.id===id)??datasets[0];
  async function remove(){if(!selected)return;
    if(!window.confirm(`Bạn muốn xóa ${selected.name}? Chỉ dữ liệu không gắn với experiment mới xóa được.`))return;
    try{await removeDataset(selected.id);setId('');setError('');}catch(e){setError(e instanceof Error?e.message:String(e));}}
  const inUse=!!selected&&jobs.some(j=>j.config.dataset_id===selected.id);
  return <><PageHeader eyebrow="WORKSPACE / DATA" title="Datasets" description="Tải dữ liệu của bạn lên, kiểm tra schema và chuẩn bị cho dự báo." action={<button className="btn btn-secondary" onClick={()=>go('wizard')}><Plus size={17}/> New experiment</button>}/>
    <div className="panel"><div className="section-heading"><h3>Upload a dataset</h3><span className="chip">CSV / XLSX</span></div><UploadZone onUploaded={ds=>{setId(ds.id);setError('');}}/></div>
    <div className="datasets-layout"><section className="panel dataset-sidebar"><div className="section-heading"><h3>Available datasets</h3><span className="chip">{datasets.length}</span></div>
      {datasets.length?datasets.map(ds=><button key={ds.id} className={`dataset-list-item ${selected?.id===ds.id?'selected':''}`} onClick={()=>setId(ds.id)}><FileSpreadsheet size={19}/><span><strong>{ds.name}</strong><small>{formatNumber(ds.rows,0)} rows · {ds.columns.length} columns</small></span></button>)
        :<EmptyState title="Không có dữ liệu" description="Upload CSV/Excel để bắt đầu." icon={<Database size={24}/>}/>}</section>
      <section className="panel dataset-main">{selected?<><div className="section-heading dataset-title"><div><h3>{selected.name}</h3><p>ID: {selected.id.slice(0,12)}</p></div><div className="inline-actions"><button className="btn btn-primary" onClick={()=>go('wizard',{dataset:selected.id})}><WandSparkles size={16}/> Use in experiment</button><button title={inUse?'Dataset đang được dùng trong experiment':'Xóa dataset'} className="icon-button danger" disabled={inUse} onClick={()=>void remove()}><Trash2 size={18}/></button></div></div>{error&&<div className="inline-error">{error}</div>}<DatasetDetails dataset={selected}/></>
        :<EmptyState title="Hãy chọn dataset" description="Chi tiết và preview sẽ xuất hiện tại đây."/>}</section></div></>;
}
