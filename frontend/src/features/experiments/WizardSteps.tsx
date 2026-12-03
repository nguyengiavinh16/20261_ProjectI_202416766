/**
 * Chức năng: giao diện 5 bước cấu hình của Experiment Wizard (bước 6 do
 * WizardPage hiển thị kết quả thực). Form chỉ tương tác với ExperimentConfig;
 * việc tạo job do WizardPage gọi API. Các trường model_params được sinh động
 * từ Python registry, không hard-code hidden_size/num_layers tại React.
 */
import { useState } from 'react';
import { AlertTriangle, Check, CircleHelp, Database, FileSpreadsheet, Info, Layers3, SlidersHorizontal } from 'lucide-react';
import type { Dataset, ExperimentConfig, ModelSpec, Task } from '../../types';
import { UploadZone } from '../datasets/UploadZone';
import { DynamicParameterForm } from '../models/DynamicParameterForm';
import { defaultParams, defaults } from './config';
import { formatNumber } from '../../components/ui/Shared';
type Props = {cfg:ExperimentConfig; onChange:(c:ExperimentConfig)=>void;dataset?:Dataset;models:ModelSpec[];datasets:Dataset[]};
const taskLabels:Record<Task,string>={time_series_forecasting:'Time Series Forecasting',tabular_regression:'Tabular Regression'};
export function DatasetStep({cfg,onChange,models,datasets}:Props){
  function choose(id:string){const ds=datasets.find(d=>d.id===id);onChange({...defaults(ds,models),name:cfg.name||'New experiment'});}
  return <div className="wizard-section"><div className="step-header"><h2>Select a dataset</h2><p>Chọn một dataset đã upload hoặc tải CSV/Excel của bạn để bắt đầu.</p></div>
    <UploadZone compact onUploaded={ds=>onChange({...defaults(ds,models),name:cfg.name||'New experiment'})}/>
    <div className="section-heading" style={{marginTop:28}}><h3>Available datasets</h3><span className="chip">{datasets.length} files</span></div>
    {datasets.length?<div className="dataset-choice-grid">{datasets.map(ds=><button key={ds.id} className={`dataset-choice ${cfg.dataset_id===ds.id?'selected':''}`} onClick={()=>choose(ds.id)}><FileSpreadsheet size={21}/><span><strong>{ds.name}</strong><small>{formatNumber(ds.rows,0)} rows · {ds.columns.length} columns</small></span>{cfg.dataset_id===ds.id&&<Check size={19}/>}</button>)}</div>
      :<div className="info-note"><Database size={17}/> Chưa có dataset. Kéo thả CSV/XLSX ở ô phía trên để bắt đầu.</div>}
    <p className="step-tip"><Info size={16}/> Dataset gốc được backend lưu theo ID riêng; không bị thay bằng dữ liệu của thí nghiệm khác.</p></div>;
}
export function PrepareStep({cfg,onChange,dataset,models}:Props) {
  const [columnSearch,setColumnSearch]=useState('');
  if(!dataset)return <p className="inline-error">Chưa chọn dataset.</p>;
  const cols=dataset.columns;
  function changeTask(task:Task){const model=models.find(m=>m.task===task);onChange({...cfg,task,model_key:model?.key??'',model_params:defaultParams(model),inventory:{...cfg.inventory,enabled:false}});}
  function changeField<K extends keyof ExperimentConfig>(key:K,value:ExperimentConfig[K]){onChange({...cfg,[key]:value});}
  const options=cols.find(c=>c.name===cfg.group_column)?.options??[];
  const candidates=cols.filter(c=>c.name!==cfg.target_column&&c.name!==cfg.time_column);
  return <div className="wizard-section"><div className="step-header"><h2>Prepare your data</h2><p>Chọn bài toán, target, features và cách chia dữ liệu. Backend sẽ thực hiện preprocessing theo train-only.</p></div>
    <div className="field"><label>Task type</label><div className="task-choice-grid">
      {(['time_series_forecasting','tabular_regression'] as Task[]).map(task=><button key={task} onClick={()=>changeTask(task)} className={`task-choice ${cfg.task===task?'selected':''}`}><Layers3 size={20}/><strong>{taskLabels[task]}</strong><small>{task==='time_series_forecasting'?'Chia theo thời gian và dự báo từ lịch sử':'Hồi quy trên các cột dạng bảng'}</small></button>)}
    </div></div><div className="form-grid-two"><div className="field"><label htmlFor="target">Target column <span className="required">*</span></label><select id="target" value={cfg.target_column} onChange={e=>{const target=e.target.value;onChange({...cfg,target_column:target,feature_columns:cfg.feature_columns.filter(c=>c!==target)})}}><option value="">Chọn target</option>{cols.map(c=><option key={c.name} value={c.name}>{c.name} ({c.dtype})</option>)}</select><small>Chỉ target dạng số được hỗ trợ trong phiên bản này.</small></div>
      {cfg.task==='time_series_forecasting'&&<div className="field"><label htmlFor="time">Time column <span className="required">*</span></label><select id="time" value={cfg.time_column??''} onChange={e=>{const t=e.target.value||null;onChange({...cfg,time_column:t,feature_columns:cfg.feature_columns.filter(c=>c!==t)})}}><option value="">Chọn cột thời gian</option>{cols.filter(c=>c.name!==cfg.target_column).map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select><small>Phải biểu diễn mốc thời gian có thể sắp xếp đúng.</small></div>}</div>
    {cfg.task==='time_series_forecasting'&&<><div className="form-grid-two"><div className="field"><label>Group column (optional)</label><select value={cfg.group_column??''} onChange={e=>onChange({...cfg,group_column:e.target.value||null,group_value:null})}><option value="">Không lọc nhóm</option>{cols.filter(c=>c.name!==cfg.target_column&&c.name!==cfg.time_column).map(c=><option key={c.name}>{c.name}</option>)}</select><small>Dùng khi dữ liệu có nhiều Store, SKU hoặc ID.</small></div>
      {cfg.group_column&&<div className="field"><label>Group value <span className="required">*</span></label>{options.length?<select value={cfg.group_value??''} onChange={e=>changeField('group_value',e.target.value||null)}><option value="">Chọn nhóm</option>{options.map(v=><option key={v}>{v}</option>)}</select>
        :<input value={cfg.group_value??''} onChange={e=>changeField('group_value',e.target.value||null)} placeholder="Ví dụ: Store 1"/>}</div>}</div>
      <div className="form-grid-three"><div className="field"><label>Lookback window</label><input type="number" min={2} max={365} value={cfg.lookback} onChange={e=>changeField('lookback',Number(e.target.value))}/></div>
      <div className="field"><label>Forecast horizon</label><input type="number" min={1} max={60} value={cfg.horizon} onChange={e=>changeField('horizon',Number(e.target.value))}/></div><div className="field"><label>Use target history</label><label className="switch-field compact-switch"><input type="checkbox" checked={cfg.include_target_history} onChange={e=>changeField('include_target_history',e.target.checked)}/><span><strong>{cfg.include_target_history?'Enabled':'Disabled'}</strong></span></label></div></div></>}
    <div className="section-heading"><h3>Feature columns</h3><small>{cfg.feature_columns.length} selected</small></div><div className="feature-toolbar"><input value={columnSearch} onChange={e=>setColumnSearch(e.target.value)} placeholder="Tìm tên cột…"/><button className="text-link" onClick={()=>changeField('feature_columns',[])}>Clear selection</button></div>
    <div className="feature-check-grid">{candidates.filter(c=>c.name.toLowerCase().includes(columnSearch.toLowerCase())).map(c=><label className="feature-check" key={c.name}><input type="checkbox" checked={cfg.feature_columns.includes(c.name)} onChange={e=>changeField('feature_columns',e.target.checked?[...cfg.feature_columns,c.name]:cfg.feature_columns.filter(n=>n!==c.name))}/><span>{c.name}<small>{c.dtype}</small></span></label>)}</div>
    <p className="step-tip"><AlertTriangle size={16}/> Chỉ chọn các cột có sẵn tại thời điểm dự báo; không được dùng thông tin của tương lai (data leakage).</p>
    <div className="section-heading"><h3>Data split & reproducibility</h3></div><div className="form-grid-three"><div className="field"><label>Validation ratio</label><input type="number" step="0.01" min="0.05" max="0.35" value={cfg.validation_size} onChange={e=>changeField('validation_size',Number(e.target.value))}/></div>
      <div className="field"><label>Test ratio</label><input type="number" step="0.01" min="0.05" max="0.35" value={cfg.test_size} onChange={e=>changeField('test_size',Number(e.target.value))}/></div><div className="field"><label>Random seed</label><input type="number" min={0} value={cfg.seed} onChange={e=>changeField('seed',Number(e.target.value))}/></div></div>
    <p className="info-note">Validation dùng để chọn tham số; test là holdout đánh giá cuối. Time-series sẽ được chia theo thứ tự thời gian.</p></div>;
}
export function ModelStep({cfg,onChange,models}:Props) {
  const compatible=models.filter(m=>m.task===cfg.task);
  const model=compatible.find(m=>m.key===cfg.model_key);
  return <div className="wizard-section"><div className="step-header"><h2>Choose a prediction model</h2><p>Chọn thuật toán phù hợp. Tham số sẽ thay đổi tự động theo Model Registry ở backend.</p></div><div className="model-choice-grid">{compatible.map(m=><button key={m.key} className={`model-choice ${cfg.model_key===m.key?'selected':''}`} onClick={()=>onChange({...cfg,model_key:m.key,model_params:defaultParams(m)})}><div className="model-choice-top"><span className="model-choice-icon"><Layers3 size={21}/></span>{cfg.model_key===m.key&&<Check size={18}/>}</div><strong>{m.label}</strong><small>{m.family}</small><p>{m.description}</p></button>)}</div>
    {model&&<div className="block-section"><div className="section-heading"><h3><SlidersHorizontal size={19}/> Model hyperparameters</h3><span className="chip">{model.params.length} options</span></div><DynamicParameterForm model={model} params={cfg.model_params} onChange={model_params=>onChange({...cfg,model_params})}/>
      <p className="step-tip"><CircleHelp size={16}/> Khi thêm/sửa hyperparameter trong Python ModelSpec, form này tự cập nhật mà không phải viết riêng cho LSTM hoặc Random Forest.</p></div>}
    <p className="info-note">LSTM yêu cầu cài PyTorch qua <code>backend/requirements-lstm.txt</code>. Các baseline/sklearn không cần Torch.</p></div>;
}
export function OptimizationStep({cfg,onChange}:Props){
  const search=cfg.hyperparameter_search;const inv=cfg.inventory;
  const changeSearch=(v:Partial<typeof search>)=>onChange({...cfg,hyperparameter_search:{...search,...v}});
  const changeInv=(v:Partial<typeof inv>)=>onChange({...cfg,inventory:{...inv,...v}});
  return <div className="wizard-section"><div className="step-header"><h2>Optional optimization</h2><p>Hai loại tối ưu hóa độc lập: chọn siêu tham số tốt hơn và quyết định tồn kho sau dự báo.</p></div>
    <div className="optimizer-card"><label className="switch-heading"><span><strong>Hyperparameter Optimization</strong><small>Random Search tìm bộ tham số có validation MAE tốt hơn.</small></span><input type="checkbox" checked={search.enabled} onChange={e=>changeSearch({enabled:e.target.checked})}/></label>
      {search.enabled&&<div className="optimization-fields"><div className="field"><label>Search method</label><select disabled><option>Random Search</option></select><small>Chưa hỗ trợ Bayesian/Optuna ở phiên bản này.</small></div><div className="field"><label>Number of trials</label><input type="number" min={1} max={30} value={search.trials} onChange={e=>changeSearch({trials:Number(e.target.value)})}/></div></div>}</div>
    <div className={`optimizer-card ${cfg.task!=='time_series_forecasting'?'disabled-card':''}`}><label className="switch-heading"><span><strong>Inventory Optimization</strong><small>Residual bootstrap + grid search để gợi ý lượng đặt hàng sau dự báo.</small></span><input type="checkbox" checked={inv.enabled&&cfg.task==='time_series_forecasting'} disabled={cfg.task!=='time_series_forecasting'} onChange={e=>changeInv({enabled:e.target.checked})}/></label>
      {cfg.task!=='time_series_forecasting'&&<p className="info-note">Chức năng tồn kho chỉ hỗ trợ Time Series Forecasting.</p>}
      {inv.enabled&&cfg.task==='time_series_forecasting'&&<div className="optimization-fields"><div className="field"><label>Target unit</label><select value={inv.demand_unit} onChange={e=>changeInv({demand_unit:e.target.value as 'units'|'revenue'})}><option value="units">Units sold (số lượng)</option><option value="revenue">Revenue (doanh thu)</option></select></div>
        {inv.demand_unit==='revenue'&&<div className="field"><label>Unit price</label><input type="number" min={0.01} step="any" value={inv.unit_price??''} onChange={e=>changeInv({unit_price:e.target.value===''?null:Number(e.target.value)})}/></div>}
        <div className="field"><label>Holding cost / unit</label><input type="number" min={0} step="any" value={inv.holding_cost} onChange={e=>changeInv({holding_cost:Number(e.target.value)})}/></div>
        <div className="field"><label>Stockout cost / unit</label><input type="number" min={0} step="any" value={inv.stockout_cost} onChange={e=>changeInv({stockout_cost:Number(e.target.value)})}/></div>
        <div className="field"><label>Order step</label><input type="number" min={1} value={inv.order_step} onChange={e=>changeInv({order_step:Number(e.target.value)})}/></div>
        <div className="field"><label>Bootstrap scenarios</label><input type="number" min={10} max={500} value={inv.scenario_count} onChange={e=>changeInv({scenario_count:Number(e.target.value)})}/></div>
        <div className="info-note full-span">Sales/revenue không phải số lượng hàng. Chỉ bật tối ưu tồn kho khi đã xác định rõ đơn vị, giá và chi phí.</div></div>}</div>
    <p className="step-tip"><Info size={16}/> Tắt cả hai lựa chọn thì hệ thống vẫn huấn luyện/dự báo bình thường với tham số đã nhập.</p></div>;
}
export function ReviewStep({cfg,onChange,dataset,models}:Props){
  const model=models.find(m=>m.key===cfg.model_key);
  const items:[string,string][]=[['Dataset',dataset?.name??'—'],['Task',taskLabels[cfg.task]],['Target',cfg.target_column],
    ['Features',cfg.feature_columns.join(', ')||'Target history only'],['Model',model?.label??cfg.model_key],
    ['Hyperparameter Search',cfg.hyperparameter_search.enabled?`Enabled · ${cfg.hyperparameter_search.trials} trials`:'Disabled'],
    ['Inventory Optimization',cfg.inventory.enabled?'Enabled':'Disabled'],['Validation / Test',`${cfg.validation_size*100}% / ${cfg.test_size*100}%`],
    ['Seed',String(cfg.seed)]];
  return <div className="wizard-section"><div className="step-header"><h2>Review & run</h2><p>Kiểm tra lại tất cả lựa chọn trước khi tạo job huấn luyện.</p></div>
    <div className="field"><label htmlFor="exp-name">Experiment name <span className="required">*</span></label><input id="exp-name" value={cfg.name} maxLength={120} onChange={e=>onChange({...cfg,name:e.target.value})} placeholder="Ví dụ: LSTM demand forecast - Store 1"/></div>
    <div className="config-review-grid">{items.map(([key,value])=><div key={key}><small>{key}</small><strong>{value}</strong></div>)}</div>
    <div className="block-section"><div className="section-heading"><h3>Model parameters</h3></div><pre className="code-block">{JSON.stringify(cfg.model_params,null,2)}</pre></div>
    <p className="step-tip"><Info size={16}/> Mỗi lần chạy tạo job ID riêng. Validation và test được đánh giá ở backend, có thể tải JSON/CSV sau khi hoàn thành.</p></div>;
}
