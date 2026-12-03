/**
 * Chức năng: catalogue model do backend registry cung cấp, xem tham số và
 * khả năng của model; tạo experiment với model được chọn chỉ bằng một nhấp.
 * Thêm model Python mới -> ModelSpec xuất hiện ở đây không cần sửa UI.
 */
import { useState } from 'react';
import { BrainCircuit, Plus, Settings2 } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import { EmptyState, PageHeader } from '../components/ui/Shared';
export function ModelsPage(){
  const {models}=useStudio();const [selectedKey,setSelectedKey]=useState('');
  const selected=models.find(m=>m.key===selectedKey)??models[0];
  return <><PageHeader eyebrow="WORKSPACE / MODEL CATALOG" title="Model Library" description="Tất cả model và siêu tham số được nạp trực tiếp từ Python Model Registry." action={<button className="btn btn-primary" onClick={()=>go('wizard',{model:selected?.key})}><Plus size={17}/> Configure model</button>}/>
    {models.length?<div className="models-layout"><section className="model-cards">{models.map(m=><button key={m.key} className={`model-card ${selected?.key===m.key?'selected':''}`} onClick={()=>setSelectedKey(m.key)}><div className="model-card-icon"><BrainCircuit size={22}/></div><div><h3>{m.label}</h3><span className="chip">{m.family}</span><span className="chip muted-chip">{m.task==='time_series_forecasting'?'Time Series':'Regression'}</span><p>{m.description}</p></div></button>)}</section>
      <section className="panel model-detail"><div className="model-detail-top"><div className="model-big-icon"><Settings2 size={24}/></div><span className="chip">Python Registry</span></div><h2>{selected?.label}</h2><p className="muted">{selected?.description}</p>
        <div className="section-heading"><h3>Parameter schema</h3><span className="chip">{selected?.params.length??0} parameters</span></div>
        {selected?.params.length?<div className="param-list">{selected.params.map(p=><div key={p.key} className="param-row"><div><strong>{p.label}</strong><code>{p.key}</code><p>{p.description}</p></div><div><span className="chip">{p.kind}</span><small>Default: {String(p.default)}</small>{p.min!==null&&<small>Min: {p.min}</small>}{p.max!==null&&<small>Max: {p.max}</small>}</div></div>)}</div>
          :<p className="info-note">Không có hyperparameters cần cấu hình.</p>}
        <button className="btn btn-primary full-width" onClick={()=>go('wizard',{model:selected.key})}>Use this model in new experiment</button>
        <p className="info-note">Muốn bổ sung model, tạo adapter Python theo <code>docs/ADD_MODEL.md</code>; không cần hard-code form trong React.</p></section></div>
      :<EmptyState title="Chưa có model" description="Kiểm tra backend, Model Registry và endpoint GET /api/models."/>}</>;
}
