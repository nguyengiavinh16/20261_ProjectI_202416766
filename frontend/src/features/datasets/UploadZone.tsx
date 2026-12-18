/**
 * Chức năng: vùng tải CSV/XLSX bằng click hoặc kéo-thả.
 * API kiểm tra extension, kích thước, số dòng; UI chỉ hiển thị trạng thái và lỗi.
 * Dùng lại tại DatasetsPage và bước đầu của Experiment Wizard.
 */
import { useRef, useState, type DragEvent } from 'react';
import { FileUp, UploadCloud } from 'lucide-react';
import { useStudio } from '../../app/StudioContext';
import type { Dataset } from '../../types';
const MAX_CSV_MB = 100;
const MAX_XLSX_MB = 20;
export function UploadZone({onUploaded,compact=false}: {onUploaded?:(ds:Dataset)=>void; compact?:boolean}) {
  const fileInput=useRef<HTMLInputElement>(null);const [drag,setDrag]=useState(false);
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const {upload}=useStudio();
  async function handle(file?:File) {
    if(!file)return;
    if(!/\.(csv|xlsx)$/i.test(file.name)){setError('Chỉ hỗ trợ .csv hoặc .xlsx');return;}
    const isXlsx = /\.xlsx$/i.test(file.name);
    const maxMb = isXlsx ? MAX_XLSX_MB : MAX_CSV_MB;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`File ${isXlsx ? '.xlsx' : '.csv'} vượt quá giới hạn ${maxMb} MB.`);
      return;
    }
    setError('');setBusy(true);
    try {const ds=await upload(file);onUploaded?.(ds);} catch(e) {setError(e instanceof Error?e.message:String(e));}
    finally {setBusy(false);if(fileInput.current)fileInput.current.value='';}
  }
  function drop(e:DragEvent<HTMLDivElement>){e.preventDefault();setDrag(false);void handle(e.dataTransfer.files[0]);}
  return <div><div role="button" tabIndex={0} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ')fileInput.current?.click();}}
      onClick={()=>fileInput.current?.click()} onDrop={drop} onDragOver={e=>{e.preventDefault();setDrag(true);}} onDragLeave={()=>setDrag(false)}
      className={`upload-zone ${drag?'is-dragging':''} ${compact?'compact':''}`}>
      <div className="upload-icon">{compact?<FileUp size={21}/>:<UploadCloud size={26}/>}</div>
      <strong>{busy?'Đang tải và kiểm tra dữ liệu…':'Kéo thả dataset vào đây hoặc bấm để chọn file'}</strong>
      <small>Hỗ trợ CSV (tối đa 100 MB) · Excel .xlsx (tối đa 20 MB)</small>
      <input aria-label="Upload dataset" ref={fileInput} type="file" hidden accept=".csv,.xlsx" onChange={e=>void handle(e.target.files?.[0])}/>
    </div>{error&&<p className="inline-error" role="alert">{error}</p>}</div>;
}
