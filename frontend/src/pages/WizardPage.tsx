/**
 * Chức năng: Experiment Wizard 6 bước thực tế (dataset -> prepare -> model ->
 * optimize -> review/run -> results), nhớ bản nháp trên trình duyệt.
 * Có thể mở Wizard từ Dataset, Model, hoặc Clone experiment đã có.
 * POST experiment chỉ ở bước Review; Results hiển thị trạng thái/job thật.
 */
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, ClipboardCopy, Download, FlaskConical, Play } from 'lucide-react';
import { go } from '../app/router';
import { useStudio } from '../app/StudioContext';
import { PageHeader } from '../components/ui/Shared';
import { DatasetStep, ModelStep, OptimizationStep, PrepareStep, ReviewStep } from '../features/experiments/WizardSteps';
import { defaults, defaultParams, MODEL_DRAFT_KEY, validateAll, wizardError } from '../features/experiments/config';
import { ProgressPanel } from '../features/experiments/ProgressPanel';
import { ExperimentResults } from '../features/results/ExperimentResults';
import type { ExperimentConfig, Route, Task } from '../types';
const labels=['Dataset','Prepare Data','Choose Model','Optimization','Review & Run','Results'];
function fromStorage():ExperimentConfig|null {
  try {const value=localStorage.getItem(MODEL_DRAFT_KEY);return value?JSON.parse(value) as ExperimentConfig:null;}catch{return null;}
}
export function WizardPage({route}: {route:Route}) {
  const {datasets,models,jobs,run}=useStudio();
  const initial=useMemo(()=>{
    const clone=route.clone?jobs.find(j=>j.id===route.clone):undefined;
    if(clone)return {...clone.config,name:`Copy of ${clone.config.name||clone.config.model_key}`};
    const ds=datasets.find(d=>d.id===route.dataset)??datasets[0];
    if(route.dataset||route.model){const cfg=defaults(ds,models);const mdl=models.find(m=>m.key===route.model);
      return mdl?{...cfg,task:mdl.task as Task,model_key:mdl.key,model_params:defaultParams(mdl)}:cfg;}
    return fromStorage()??defaults(ds,models);
  },[route.clone,route.dataset,route.model,datasets,models,jobs]);
  const [cfg,setCfg]=useState<ExperimentConfig>(initial);
  const [step,setStep]=useState(0);const [jobId,setJobId]=useState('');const [error,setError]=useState('');const [busy,setBusy]=useState(false);
  const dataset=datasets.find(d=>d.id===cfg.dataset_id);
  const model=models.find(m=>m.key===cfg.model_key);
  const job=jobs.find(j=>j.id===jobId);
  useEffect(()=>{try{localStorage.setItem(MODEL_DRAFT_KEY,JSON.stringify(cfg));}catch{/* Private mode or storage full. */}},[cfg]);
  function update(next:ExperimentConfig){setCfg(next);setError('');}
  function next(){if(step>=4)return;const issue=wizardError(step,cfg,dataset,model);
    if(issue){setError(issue);return;}setError('');setStep(s=>s+1);window.scrollTo({top:0,behavior:'smooth'});}
  function previous(){setError('');setStep(s=>Math.max(s-1,0));}
  async function launch(){const failure=validateAll(cfg,dataset,model);if(failure){setError(failure.error);setStep(failure.step);return;}
    setError('');setBusy(true);try{const id=await run(cfg);setJobId(id);setStep(5);window.scrollTo({top:0,behavior:'smooth'});}
    catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
  function downloadConfig(){const blob=new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);const link=document.createElement('a');
    link.href=url;link.download='experiment-config.json';link.click();URL.revokeObjectURL(url);}
  return <><PageHeader eyebrow="WORKSPACE / NEW EXPERIMENT" title="Create an experiment" description="Thiết lập đầy đủ từ dữ liệu tới kết quả theo quy trình 6 bước." action={<button className="btn btn-secondary" onClick={()=>go('experiments')}><FlaskConical size={16}/> View experiments</button>}/>
    <div className="wizard-layout"><aside className="wizard-rail"><div className="wizard-rail-heading"><strong>Setup progress</strong><span>{step+1} / 6 steps</span></div><nav aria-label="Experiment wizard steps">{labels.map((label,i)=><button key={label} disabled={i>step||step===5&&i===5&&!jobId} className={`wizard-nav-step ${i===step?'current':''} ${i<step?'completed':''}`} onClick={()=>{setStep(i);setError('')}}><span className="wizard-step-num">{i<step?<Check size={15}/>:String(i+1).padStart(2,'0')}</span><span>{label}</span></button>)}</nav><div className="rail-note"><strong>Draft auto-saved</strong><p>Thông số chưa chạy được lưu tạm trên trình duyệt; job đã chạy được lưu trên backend.</p></div></aside>
      <section className="panel wizard-main"><div className="wizard-topline"><span className="chip">STEP {String(step+1).padStart(2,'0')} / 06</span><span>{labels[step]}</span></div>
        {step===0&&<DatasetStep cfg={cfg} onChange={update} dataset={dataset} models={models} datasets={datasets}/>}
        {step===1&&<PrepareStep cfg={cfg} onChange={update} dataset={dataset} models={models} datasets={datasets}/>}
        {step===2&&<ModelStep cfg={cfg} onChange={update} dataset={dataset} models={models} datasets={datasets}/>}
        {step===3&&<OptimizationStep cfg={cfg} onChange={update} dataset={dataset} models={models} datasets={datasets}/>}
        {step===4&&<ReviewStep cfg={cfg} onChange={update} dataset={dataset} models={models} datasets={datasets}/>}
        {step===5&&<div className="wizard-section"><div className="step-header"><h2>Experiment results</h2><p>Tiến trình huấn luyện và kết quả được cập nhật từ FastAPI.</p></div>
          {job?<><ProgressPanel job={job}/>{job.status==='completed'&&<><div className="step-result-actions"><button className="btn btn-primary" onClick={()=>go('results',{id:job.id})}>Open full results <ArrowRight size={16}/></button><button className="btn btn-secondary" onClick={()=>go('experiments',{id:job.id})}>Experiment details</button></div><ExperimentResults job={job}/></>}</>
            :<p className="info-note">Đang lấy trạng thái experiment từ backend...</p>}</div>}
        {error&&<p className="inline-error" role="alert">{error}</p>}
        <div className="wizard-footer"><button className="btn btn-secondary" onClick={previous} disabled={step===0||step===5}><ChevronLeft size={16}/> Back</button><div className="wizard-footer-right">
          {step===4&&<><button className="btn btn-secondary" onClick={downloadConfig}><Download size={16}/> JSON</button><button className="btn btn-secondary" onClick={()=>void navigator.clipboard?.writeText(JSON.stringify(cfg,null,2)).then(()=>setError('')).catch(()=>setError('Clipboard không khả dụng. Hãy dùng nút tải JSON.'))}><ClipboardCopy size={16}/> Copy</button></>}
          {step<4&&<button className="btn btn-primary" onClick={next}>Continue <ArrowRight size={16}/></button>}
          {step===4&&<button className="btn btn-primary" disabled={busy} onClick={()=>void launch()}><Play size={16}/> {busy?'Creating job…':'Run experiment'}</button>}
          {step===5&&<button className="btn btn-primary" onClick={()=>{setJobId('');setStep(0);setError('')}}><ArrowLeft size={16}/> Start another</button>}
        </div></div>
      </section></div></>;
}
