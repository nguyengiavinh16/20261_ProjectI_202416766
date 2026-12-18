/**
 * Chức năng: tạo form siêu tham số dựa trên ModelSpec.params từ backend.
 * Mỗi model mới chỉ cần khai báo ModelSpec trong Python Registry; UI tự sinh
 * input số nguyên/số thực/boolean/dropdown với min/max/description.
 */
import type { ModelSpec, ParameterSpec, ParamValue } from '../../types';
function ParamControl({spec,value,onChange}: {spec:ParameterSpec;value:ParamValue;onChange:(v:ParamValue)=>void}) {
  const fieldId=`param-${spec.key}`;
  if(spec.kind==='bool')return <label className="switch-field"><input type="checkbox" checked={Boolean(value)} onChange={e=>onChange(e.target.checked)}/><span><strong>{spec.label}</strong><small>{spec.description}</small></span></label>;
  return <div className="field"><label htmlFor={fieldId}>{spec.label}</label>
    {spec.kind==='choice'?<select id={fieldId} value={String(value)} onChange={e=>{
      const match=spec.choices?.find(v=>String(v)===e.target.value);onChange(match??e.target.value);
    }}>{spec.choices?.map(choice=><option key={String(choice)} value={String(choice)}>{String(choice)}</option>)}</select>
    :<input id={fieldId} type="number" value={value as number} min={spec.min??undefined} max={spec.max??undefined}
      step={spec.step??(spec.kind==='int'?1:'any')} onChange={e=>onChange(spec.kind==='int'?Math.trunc(Number(e.target.value)):Number(e.target.value))}/>}
    <small>{spec.description}</small></div>;
}
export function DynamicParameterForm({model,params,onChange}: {model:ModelSpec;params:Record<string,ParamValue>;onChange:(params:Record<string,ParamValue>)=>void}) {
  if(!model.params.length)return <p className="info-note">Model này không cần tham số bổ sung.</p>;
  return <div className="form-grid-two">{model.params.map(spec=><ParamControl key={spec.key} spec={spec} value={params[spec.key]??spec.default}
    onChange={value=>onChange({...params,[spec.key]:value})}/>)}</div>;
}
