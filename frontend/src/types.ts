/**
 * Chức năng: định nghĩa hợp đồng TypeScript giữa frontend React và API FastAPI.
 * Khi backend thêm field vào JSON, cập nhật type tại đây. Model-specific fields
 * KHÔNG hardcode: danh sách tham số lấy từ GET /api/models (ModelSpec.params).
 */
export type Task = 'tabular_regression' | 'time_series_forecasting';
export type ParamValue = string | number | boolean;
export type ParameterSpec = {
  key: string; label: string; kind: 'int' | 'float' | 'bool' | 'choice';
  description: string; default: ParamValue; min: number | null; max: number | null;
  step: number | null; choices: ParamValue[] | null; search_values: ParamValue[];
};
export type ModelSpec = {
  key: string; label: string; description: string; task: Task; family: string; params: ParameterSpec[];
};
export type ColumnSummary = { name: string; dtype: string; missing: number; examples: string[]; options: string[] };
export type Dataset = {
  id: string; name: string; rows: number; columns: ColumnSummary[];
  preview: Array<Record<string, string | number | boolean | null>>;
};
export type SearchConfig = { enabled: boolean; method: 'random_search'; trials: number };
export type InventoryConfig = {
  enabled: boolean; demand_unit: 'units' | 'revenue'; unit_price: number | null;
  holding_cost: number; stockout_cost: number; order_step: number; scenario_count: number;
};
export type ExperimentConfig = {
  name: string; dataset_id: string; task: Task; target_column: string;
  feature_columns: string[]; model_key: string; model_params: Record<string, ParamValue>;
  hyperparameter_search: SearchConfig; inventory: InventoryConfig;
  validation_size: number; test_size: number; seed: number;
  time_column: string | null; group_column: string | null; group_value: string | null;
  lookback: number; horizon: number; include_target_history: boolean;
};
export type Metrics = { mae: number; rmse: number; r2: number | null; wape_percent: number | null };
export type Prediction = {
  date?: string; row_index?: number; actual: number; predicted: number; order_quantity?: number;
};
export type Result = {
  model_key: string; task: Task; chosen_params: Record<string, unknown>;
  validation_metrics: Metrics; test_metrics: Metrics;
  split_sizes: Record<string, number>; hyperparameter_search_enabled: boolean;
  search_history: Array<{ trial: number; params: Record<string, unknown>; metrics: Metrics }>;
  training_history: Array<{ epoch: number; train_mse: number; val_mse: number }>;
  inventory: null | {
    estimated_expected_total_cost: number; realized_total_cost: number;
    realized_holding_cost: number; realized_stockout_cost: number;
    realized_stockout_rate: number; unit_interpretation: string; note: string;
  };
  prediction_preview: Prediction[]; prediction_count: number; artifacts: string[]; notes: string[];
};
export type JobStatus = 'queued' | 'running' | 'completed' | 'failed';
export type ExperimentJob = {
  id: string; status: JobStatus; progress: number; message: string; error: string | null;
  config: ExperimentConfig; created_at: string; updated_at: string; result: Result | null;
};
export type PageKey = 'dashboard' | 'datasets' | 'models' | 'experiments' | 'wizard' | 'results' | 'settings';
export type Route = { page: PageKey; id?: string; dataset?: string; model?: string; clone?: string };
