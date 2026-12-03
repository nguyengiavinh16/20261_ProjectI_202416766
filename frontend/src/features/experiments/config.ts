/**
 * Chức năng: tạo cấu hình mặc định và kiểm tra hợp lệ theo từng bước Wizard.
 * Các hyperparameters của model lấy từ registry thay vì hard-code từng model.
 * Backend Pydantic tiếp tục kiểm tra toàn bộ trước khi tạo job (validation 2 lớp).
 */
import type { Dataset, ExperimentConfig, ModelSpec, Task } from '../../types';
export const MODEL_DRAFT_KEY='ml-studio:wizard:v2';
export function defaults(dataset:Dataset|undefined,models:ModelSpec[]):ExperimentConfig {
  const date=dataset?.columns.find(c=>/date|time|timestamp/i.test(c.name))?.name??null;
  const numeric=dataset?.columns.filter(c=>/int|float|double|number|decimal/i.test(c.dtype))??[];
  const target=numeric.at(-1)?.name??dataset?.columns.at(-1)?.name??'';
  const task:Task=date?'time_series_forecasting':'tabular_regression';
  const model=models.find(m=>m.task===task)??models[0];
  return {name:'New forecasting experiment',dataset_id:dataset?.id??'',task,target_column:target,
    feature_columns: numeric.map(c=>c.name).filter(c=>c!==target).slice(0,5),
    model_key:model?.key??'',model_params:defaultParams(model),
    hyperparameter_search:{enabled:false,method:'random_search',trials:5},
    inventory:{enabled:false,demand_unit:'units',unit_price:null,holding_cost:1,stockout_cost:5,order_step:10,scenario_count:50},
    validation_size:0.15,test_size:0.15,seed:42,time_column:date,group_column:null,group_value:null,
    lookback:30,horizon:1,include_target_history:true};
}
export function defaultParams(model:ModelSpec|undefined):ExperimentConfig['model_params'] {
  return Object.fromEntries((model?.params??[]).map(p=>[p.key,p.default]));
}
export function wizardError(step:number,cfg:ExperimentConfig,dataset:Dataset|undefined,model:ModelSpec|undefined):string|null {
  if(step===0)return dataset?null:'Hãy chọn hoặc upload dataset trước.';
  if(!dataset)return 'Dataset không còn tồn tại.';
  const all=new Set(dataset.columns.map(c=>c.name));
  if(step===1){
    if(!all.has(cfg.target_column))return 'Hãy chọn cột mục tiêu hợp lệ.';
    if(!/int|float|double|number|decimal/i.test(dataset.columns.find(c=>c.name===cfg.target_column)?.dtype??''))return 'Target phải là cột số để chạy bài toán hồi quy/dự báo.';
    if(cfg.feature_columns.some(c=>!all.has(c)||c===cfg.target_column))return 'Features không hợp lệ hoặc trùng target.';
    if(cfg.task==='tabular_regression'&&!cfg.feature_columns.length)return 'Hồi quy bảng cần ít nhất một feature.';
    if(cfg.task==='time_series_forecasting'&&(!cfg.time_column||!all.has(cfg.time_column)))return 'Dự báo chuỗi thời gian cần chọn cột thời gian.';
    if(cfg.group_column&&!cfg.group_value)return 'Hãy chọn giá trị nhóm muốn dự báo.';
    if(cfg.task==='time_series_forecasting'&&!cfg.feature_columns.length&&!cfg.include_target_history)return 'LSTM cần ít nhất một feature hoặc lịch sử target.';
    if(cfg.validation_size<.05||cfg.validation_size>.35||cfg.test_size<.05||cfg.test_size>.35||cfg.validation_size+cfg.test_size>=.6)return 'Validation/test ratio không hợp lệ.';
    if(cfg.lookback<2||cfg.lookback>365||cfg.horizon<1||cfg.horizon>60)return 'Lookback/horizon nằm ngoài giới hạn hỗ trợ.';
  }
  if(step===2){
    if(!model||model.task!==cfg.task)return 'Chọn model tương thích với task.';
    for(const p of model.params){const v=cfg.model_params[p.key];if(v===undefined)return `Thiếu tham số ${p.label}.`;
      if(typeof v==='number'&&(!Number.isFinite(v)||(p.min!==null&&v<p.min)||(p.max!==null&&v>p.max)))return `Tham số ${p.label} vượt giới hạn.`;
    }
  }
  if(step===3){
    if(cfg.hyperparameter_search.enabled&&(cfg.hyperparameter_search.trials<1||cfg.hyperparameter_search.trials>30))return 'Random Search hỗ trợ 1–30 trials.';
    if(cfg.inventory.enabled){
      if(cfg.task!=='time_series_forecasting')return 'Inventory optimization chỉ hỗ trợ chuỗi thời gian.';
      if(cfg.inventory.demand_unit==='revenue'&&!(cfg.inventory.unit_price&&cfg.inventory.unit_price>0))return 'Cần unit_price > 0 khi target là doanh thu.';
      if(cfg.inventory.holding_cost===0&&cfg.inventory.stockout_cost===0)return 'Phải có ít nhất một loại chi phí > 0.';
    }
  }
  if(step===4&&!cfg.name.trim())return 'Hãy đặt tên cho experiment.';
  return null;
}
export function validateAll(cfg:ExperimentConfig,dataset:Dataset|undefined,model:ModelSpec|undefined) {
  for(let step=0;step<=4;step++){const error=wizardError(step,cfg,dataset,model);if(error)return {step,error};}
  return null;
}
