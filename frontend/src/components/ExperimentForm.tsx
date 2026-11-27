/**
 * ExperimentForm: tạo cấu hình động, chọn dataset columns/model/siêu tham số.
 * Chức năng:
 * - Dựa vào GET /api/models để sinh form model_params không hard-code LSTM/RF.
 * - Tách hai checkbox: hyperparameter search và inventory optimization.
 * - Điều khiển task, target, features, date, group filter, lookback/horizon, split.
 * - Có nút xuất config JSON để dùng lại/reproduce experiment.
 *
 * Khi thêm model mới, UI tự hiển thị model nếu ModelSpec đã đăng ký ở backend.
 * Khi thêm trường cấu hình toàn cục, bổ sung types.ts và form tại đây.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ClipboardCopy, Settings2, SlidersHorizontal } from 'lucide-react';
import type { Dataset, ExperimentConfig, ModelSpec, ParameterSpec, Task } from '../types';

type Props = {
  dataset: Dataset | null;
  models: ModelSpec[];
  onRun: (cfg: ExperimentConfig) => Promise<void>;
  busy: boolean;
};
const defaultInventory: ExperimentConfig['inventory'] = {
  enabled: false, demand_unit: 'units', unit_price: null,
  holding_cost: 1, stockout_cost: 5, order_step: 10, scenario_count: 50,
};
function firstParamValues(model?: ModelSpec): ExperimentConfig['model_params'] {
  return Object.fromEntries((model?.params ?? []).map((p) => [p.key, p.default]));
}
function initialConfig(dataset: Dataset | null, models: ModelSpec[]): ExperimentConfig {
  const names = dataset?.columns ?? [];
  const numeric = names.filter(c => /int|float|double|number/i.test(c.dtype)).map(c => c.name);
  const target = numeric.at(-1) ?? names.at(-1)?.name ?? '';
  const date = names.find(c => /date|time/i.test(c.name))?.name ?? '';
  const task: Task = date ? 'time_series_forecasting' : 'tabular_regression';
  const model = models.find(m => m.task === task) ?? models[0];
  return {
    dataset_id: dataset?.id ?? '', task, target_column: target,
    feature_columns: numeric.filter(x => x !== target).slice(0, 6),
    model_key: model?.key ?? '', model_params: firstParamValues(model),
    hyperparameter_search: { enabled: false, method: 'random_search', trials: 5 },
    inventory: { ...defaultInventory },
    validation_size: 0.15, test_size: 0.15, seed: 42,
    time_column: date || null, group_column: null, group_value: null,
    lookback: 30, horizon: 1, include_target_history: true,
  };
}

function DynamicParam({ spec, value, setValue }: {
  spec: ParameterSpec;
  value: string | number | boolean;
  setValue: (value: string | number | boolean) => void;
}) {
  if (spec.kind === 'bool') return <label className="checkbox-row"><input type="checkbox" checked={Boolean(value)} onChange={(e) => setValue(e.target.checked)}/>{spec.label}</label>;
  return <label className="field"><span>{spec.label}</span>
    {spec.kind === 'choice' ? <select value={String(value)} onChange={(e) => setValue(e.target.value)}>
      {spec.choices?.map(v => <option value={String(v)} key={String(v)}>{String(v)}</option>)}
    </select> : <input type="number" value={String(value)} min={spec.min ?? undefined} max={spec.max ?? undefined}
      step={spec.step ?? (spec.kind === 'int' ? 1 : 'any')}
      onChange={(e) => setValue(spec.kind === 'int' ? Math.trunc(Number(e.target.value)) : Number(e.target.value))}/>}
    <small>{spec.description}</small>
  </label>;
}

export function ExperimentForm({ dataset, models, onRun, busy }: Props) {
  const [cfg, setCfg] = useState<ExperimentConfig>(() => initialConfig(dataset, models));
  const [formError, setFormError] = useState('');
  // Dataset mới => reset cấu hình vì tên cột cũ không còn hợp lệ.
  useEffect(() => setCfg(initialConfig(dataset, models)), [dataset?.id, models]);
  const compatible = useMemo(() => models.filter(m => m.task === cfg.task), [models, cfg.task]);
  const selectedModel = compatible.find(m => m.key === cfg.model_key);
  const cols = dataset?.columns ?? [];
  const update = <K extends keyof ExperimentConfig>(key: K, value: ExperimentConfig[K]) => setCfg(v => ({ ...v, [key]: value }));
  function changeTask(task: Task) {
    const model = models.find(m => m.task === task);
    setCfg(v => ({ ...v, task, model_key: model?.key ?? '', model_params: firstParamValues(model),
      inventory: { ...v.inventory, enabled: false } }));
  }
  function changeModel(key: string) {
    const model = compatible.find(m => m.key === key);
    setCfg(v => ({ ...v, model_key: key, model_params: firstParamValues(model) }));
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError('');
    if (!dataset) return setFormError('Hãy tải/chọn dataset trước.');
    if (!cfg.target_column || !cfg.model_key) return setFormError('Chưa chọn target/model.');
    if (cfg.task === 'time_series_forecasting' && !cfg.time_column) return setFormError('Hãy chọn cột thời gian.');
    if (cfg.task === 'tabular_regression' && !cfg.feature_columns.length) return setFormError('Hãy chọn ít nhất một feature.');
    if (cfg.inventory.enabled && cfg.inventory.demand_unit === 'revenue' && !(cfg.inventory.unit_price && cfg.inventory.unit_price > 0)) {
      return setFormError('Chế độ revenue cần giá bán/unit_price > 0.');
    }
    try { await onRun(cfg); } catch (e) { setFormError(e instanceof Error ? e.message : String(e)); }
  }
  async function copyConfig() {
    try { await navigator.clipboard.writeText(JSON.stringify(cfg, null, 2)); }
    catch { setFormError('Trình duyệt không cho phép clipboard. Dùng console hoặc tải config khi chạy xong.'); }
  }
  return <form className="panel" onSubmit={(e) => void submit(e)}>
    <div className="section-title"><span className="step">02</span><h2>Cấu hình thí nghiệm</h2><Settings2 size={18}/></div>
    <div className="form-grid">
      <label className="field"><span>Task type</span><select value={cfg.task} onChange={e => changeTask(e.target.value as Task)}>
        <option value="time_series_forecasting">Dự báo chuỗi thời gian</option><option value="tabular_regression">Hồi quy bảng</option>
      </select></label>
      <label className="field"><span>Cột mục tiêu (Target)</span><select value={cfg.target_column} onChange={e => update('target_column', e.target.value)}>
        <option value="">Chọn cột…</option>{cols.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
      </select></label>
    </div>
    {cfg.task === 'time_series_forecasting' && <div className="form-grid">
      <label className="field"><span>Cột ngày/giờ</span><select value={cfg.time_column ?? ''} onChange={e => update('time_column', e.target.value || null)}>
        <option value="">Chọn ngày/giờ…</option>{cols.filter(c => c.name !== cfg.target_column).map(c => <option key={c.name}>{c.name}</option>)}
      </select><small>Được sort trước khi chia theo thời gian.</small></label>
      <label className="field"><span>Lọc theo nhóm (nếu nhiều store/ID)</span><select value={cfg.group_column ?? ''} onChange={e => setCfg(v => ({ ...v, group_column: e.target.value || null, group_value: null }))}>
        <option value="">Không lọc nhóm</option>{cols.filter(c => c.name !== cfg.target_column && c.name !== cfg.time_column).map(c => <option key={c.name}>{c.name}</option>)}
      </select></label>
      {cfg.group_column && <label className="field"><span>Giá trị nhóm (ví dụ Store = 1)</span>
        {cols.find(c => c.name === cfg.group_column)?.options.length ?
          <select value={cfg.group_value ?? ''} onChange={e => update('group_value', e.target.value)}>
            <option value="">Chọn nhóm…</option>{cols.find(c => c.name === cfg.group_column)?.options.map(v => <option key={v}>{v}</option>)}
          </select> : <input value={cfg.group_value ?? ''} onChange={e => update('group_value', e.target.value)} placeholder="Ví dụ: 1"/>}
      </label>}
      <label className="field"><span>Lookback (số bước lịch sử)</span><input type="number" min={2} max={365} value={cfg.lookback} onChange={e => update('lookback', Number(e.target.value))}/></label>
      <label className="field"><span>Horizon (bước dự báo)</span><input type="number" min={1} max={60} value={cfg.horizon} onChange={e => update('horizon', Number(e.target.value))}/></label>
      <label className="checkbox-row wide"><input type="checkbox" checked={cfg.include_target_history}
        onChange={e => update('include_target_history', e.target.checked)}/>Cho phép dùng lịch sử target làm đặc trưng LSTM</label>
    </div>}
    <div className="field"><span>Feature columns {cfg.task === 'time_series_forecasting' ? '(các biến lịch sử)' : ''}</span>
      <div className="feature-grid">{cols.filter(c => c.name !== cfg.target_column && (cfg.task === 'tabular_regression' || c.name !== cfg.time_column))
        .map(c => <label key={c.name} className="checkbox-row"><input type="checkbox" checked={cfg.feature_columns.includes(c.name)}
          onChange={e => update('feature_columns', e.target.checked ? [...cfg.feature_columns, c.name] : cfg.feature_columns.filter(x => x !== c.name))}/>{c.name}</label>)}</div>
      <small>Chỉ chọn feature có sẵn ở thời điểm dự báo. Tránh cột chứa thông tin tương lai (leakage).</small>
    </div>
    <hr className="subtle-divider"/>
    <div className="section-subtitle"><SlidersHorizontal size={18}/><h3>Model & Hyperparameters</h3></div>
    <label className="field"><span>Model</span><select value={cfg.model_key} onChange={e => changeModel(e.target.value)}>
      {compatible.map(m => <option key={m.key} value={m.key}>{m.label} · {m.family}</option>)}</select>
      <small>{selectedModel?.description}</small>
    </label>
    <div className="form-grid">{selectedModel?.params.map(p => <DynamicParam key={p.key} spec={p}
      value={cfg.model_params[p.key] ?? p.default} setValue={value => update('model_params', { ...cfg.model_params, [p.key]: value })}/>)}</div>
    {!selectedModel?.params.length && <p className="helper">Model baseline này không cần hyperparameters.</p>}
    <hr className="subtle-divider"/>
    <label className="checkbox-row feature-switch"><input type="checkbox" checked={cfg.hyperparameter_search.enabled}
      onChange={e => update('hyperparameter_search', { ...cfg.hyperparameter_search, enabled: e.target.checked })}/>
      <span><strong>Tìm siêu tham số tự động</strong><small>Random Search chọn cấu hình có validation MAE thấp nhất; không chạm test.</small></span></label>
    {cfg.hyperparameter_search.enabled && <label className="field"><span>Số lần thử (1–30)</span>
      <input type="number" min={1} max={30} value={cfg.hyperparameter_search.trials}
        onChange={e => update('hyperparameter_search', { ...cfg.hyperparameter_search, trials: Number(e.target.value) })}/></label>}
    {cfg.task === 'time_series_forecasting' && <>
      <label className="checkbox-row feature-switch"><input type="checkbox" checked={cfg.inventory.enabled}
        onChange={e => update('inventory', { ...cfg.inventory, enabled: e.target.checked })}/>
        <span><strong>Tối ưu tồn kho sau dự báo</strong><small>Residual bootstrap + grid search để chọn số lượng đặt hàng Q; không sửa model.</small></span></label>
      {cfg.inventory.enabled && <div className="form-grid inventory-options">
        <label className="field"><span>Ý nghĩa của target</span><select value={cfg.inventory.demand_unit}
          onChange={e => update('inventory', { ...cfg.inventory, demand_unit: e.target.value as 'units' | 'revenue' })}>
          <option value="units">Số lượng hàng (units)</option><option value="revenue">Doanh thu (quy đổi sang units)</option>
        </select></label>
        {cfg.inventory.demand_unit === 'revenue' && <label className="field"><span>Giá bán mỗi đơn vị hàng</span><input type="number" min={0.01} step="any" value={cfg.inventory.unit_price ?? ''}
          onChange={e => update('inventory', { ...cfg.inventory, unit_price: Number(e.target.value) || null })}/></label>}
        {([['holding_cost','Chi phí tồn kho/unit'], ['stockout_cost','Chi phí thiếu hàng/unit'], ['order_step','Bước đặt hàng'], ['scenario_count','Số kịch bản bootstrap']] as const)
          .map(([key, label]) => <label className="field" key={key}><span>{label}</span><input type="number" min={key === 'scenario_count' ? 10 : key === 'order_step' ? 1 : 0}
            step={key === 'holding_cost' || key === 'stockout_cost' ? 'any' : 1} value={cfg.inventory[key]}
            onChange={e => update('inventory', { ...cfg.inventory, [key]: Number(e.target.value) })}/></label>)}
        <p className="helper wide">Target là Sales (tiền) không đồng nghĩa demand (đơn vị). Hãy nhập unit_price có cơ sở nếu đổi từ doanh thu.</p>
      </div>}
    </>}
    <hr className="subtle-divider"/>
    <div className="form-grid three">
      <label className="field"><span>Validation ratio</span><input type="number" min={0.05} max={0.35} step={0.05} value={cfg.validation_size}
        onChange={e => update('validation_size', Number(e.target.value))}/></label>
      <label className="field"><span>Test ratio</span><input type="number" min={0.05} max={0.35} step={0.05} value={cfg.test_size}
        onChange={e => update('test_size', Number(e.target.value))}/></label>
      <label className="field"><span>Random seed</span><input type="number" min={0} value={cfg.seed} onChange={e => update('seed', Number(e.target.value))}/></label>
    </div>
    {formError && <p className="error">{formError}</p>}
    <div className="buttons"><button type="button" className="btn ghost" onClick={() => void copyConfig()}><ClipboardCopy size={16}/> Sao chép cấu hình JSON</button>
      <button type="submit" className="btn accent" disabled={!dataset || busy}>{busy ? 'Đang tạo job…' : 'Chạy thí nghiệm →'}</button></div>
  </form>;
}
