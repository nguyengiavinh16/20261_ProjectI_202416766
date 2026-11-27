/**
 * Kiểu dữ liệu TypeScript dùng chung trong toàn bộ frontend.
 * Chức năng: đồng bộ request/response với backend/app/schemas.py và GET /api/models.
 * Khi thêm trường mới trong API, cập nhật type tương ứng ở đây; hạn chế dùng any.
 * Siêu tham số model không hard-code: ModelSpec.params lấy trực tiếp từ API.
 */
export type Task = 'tabular_regression' | 'time_series_forecasting';

export type ParameterSpec = {
  key: string;
  label: string;
  kind: 'int' | 'float' | 'bool' | 'choice';
  description: string;
  default: number | string | boolean;
  min: number | null;
  max: number | null;
  step: number | null;
  choices: Array<number | string | boolean> | null;
  search_values: Array<number | string | boolean>;
};

export type ModelSpec = {
  key: string;
  label: string;
  description: string;
  family: string;
  task: Task;
  params: ParameterSpec[];
};

export type ColumnSummary = {
  name: string;
  dtype: string;
  missing: number;
  examples: string[];
  options: string[];
};

export type Dataset = {
  id: string;
  name: string;
  rows: number;
  columns: ColumnSummary[];
  preview: Array<Record<string, string | number | boolean | null>>;
};

export type SearchConfig = { enabled: boolean; method: 'random_search'; trials: number };
export type InventoryConfig = {
  enabled: boolean;
  demand_unit: 'units' | 'revenue';
  unit_price: number | null;
  holding_cost: number;
  stockout_cost: number;
  order_step: number;
  scenario_count: number;
};

export type ExperimentConfig = {
  dataset_id: string;
  task: Task;
  target_column: string;
  feature_columns: string[];
  model_key: string;
  model_params: Record<string, number | boolean | string>;
  hyperparameter_search: SearchConfig;
  inventory: InventoryConfig;
  validation_size: number;
  test_size: number;
  seed: number;
  time_column: string | null;
  group_column: string | null;
  group_value: string | null;
  lookback: number;
  horizon: number;
  include_target_history: boolean;
};

export type Metrics = {
  mae: number;
  rmse: number;
  r2: number | null;
  wape_percent: number | null;
};

export type Prediction = {
  date?: string;
  row_index?: number;
  actual: number;
  predicted: number;
  order_quantity?: number;
};

export type Result = {
  model_key: string;
  task: Task;
  chosen_params: Record<string, unknown>;
  validation_metrics: Metrics;
  test_metrics: Metrics;
  split_sizes: Record<string, number>;
  hyperparameter_search_enabled: boolean;
  search_history: Array<{ trial: number; params: Record<string, unknown>; metrics: Metrics }>;
  training_history: Array<{ epoch: number; train_mse: number; val_mse: number }>;
  inventory: null | {
    estimated_expected_total_cost: number;
    realized_total_cost: number;
    realized_holding_cost: number;
    realized_stockout_cost: number;
    realized_stockout_rate: number;
    unit_interpretation: string;
    note: string;
  };
  prediction_preview: Prediction[];
  prediction_count: number;
  artifacts: string[];
  notes: string[];
};

export type ExperimentJob = {
  id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progress: number;
  message: string;
  error: string | null;
  config: ExperimentConfig;
  created_at: string;
  updated_at: string;
  result: Result | null;
};
