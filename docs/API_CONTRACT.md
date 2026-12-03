<!-- Tài liệu hợp đồng API: mapping frontend <-> FastAPI, payload, lỗi, artifacts.
     Mọi thay đổi endpoint phải cập nhật đây và frontend/src/api/client.ts. -->
# API Contract (v1)

Base URL: `http://127.0.0.1:8000/api`. Docs tương tác: `http://127.0.0.1:8000/docs`.

| HTTP | Endpoint | Mục đích |
|---|---|---|
| GET | `/api/health` | Kiểm tra server sống |
| GET | `/api/models` | Danh sách model, `ModelSpec.params` phục vụ form động |
| POST | `/api/datasets` | `multipart/form-data` field `file`; lưu CSV/XLSX |
| GET | `/api/datasets` | Liệt kê metadata đã lưu |
| GET | `/api/datasets/{id}` | Số dòng, cột, missing, preview, group options |
| POST | `/api/experiments` | Tạo job; trả 202 `{experiment_id,status}` |
| GET | `/api/experiments` | Lịch sử 25 jobs |
| GET | `/api/experiments/{id}` | Job status/progress/result |
| GET | `/api/experiments/{id}/download/{kind}` | `predictions`, `configuration`, `model`, `lstm_model`, `preprocessing` |

Ví dụ JSON (đã thay `dataset_id` bằng ID trả về từ upload):

```json
{
  "dataset_id": "PUT_YOUR_UPLOADED_DATASET_ID_HERE",
  "task": "time_series_forecasting",
  "target_column": "UnitsSold",
  "feature_columns": ["Promo", "Open", "DayOfWeek"],
  "time_column": "Date",
  "group_column": "Store",
  "group_value": "1",
  "lookback": 30,
  "horizon": 1,
  "include_target_history": true,
  "model_key": "lstm",
  "model_params": {"hidden_size": 32, "num_layers": 2, "dropout": 0.2,
                   "epochs": 8, "batch_size": 32, "learning_rate": 0.001,
                   "patience": 5, "gradient_clip": 1.0},
  "hyperparameter_search": {"enabled": false, "method": "random_search", "trials": 5},
  "inventory": {"enabled": true, "demand_unit": "units", "holding_cost": 1,
                "stockout_cost": 5, "order_step": 10, "scenario_count": 50},
  "validation_size": 0.15,
  "test_size": 0.15,
  "seed": 42
}
```

**Mã lỗi:** 400 lỗi file/kích thước; 404 không tìm thấy ID; 422 Pydantic hoặc model params không hợp lệ; 500 chỉ lỗi runtime ngoài dự đoán. Job model lỗi lúc chạy cập nhật `{status:'failed',error:'...'}` và vẫn đọc được qua GET.

**Cơ chế polling:** `POST` xong lấy `experiment_id`; gọi GET sau mỗi ~1.5 giây đến `completed/failed`. Cấu hình và metrics lưu trên server; UI không tin state cục bộ là nguồn kết quả thực nghiệm.

**Artifact download:** chỉ dùng loại `kind` trong allowlist ở `job_store.py`. CSV dự báo có `actual,predicted,date,row_index,order_quantity` tùy task. LSTM cần cả `model.pt` lẫn `preprocessing.joblib` để tái hiện inference.

## v2 Dashboard + Wizard API additions

- `ExperimentRequest` now accepts optional `name` (1–120 characters, default `Untitled experiment`); it is stored in each experiment's config to display and clone from React.
- `DELETE /api/datasets/{dataset_id}` returns `204` if the dataset is unused; returns `409` if any experiment references it, or `404` if missing. This intentionally protects reproducibility.
- Frontend uses relative `/api` to connect locally through Vite proxy or Docker through Nginx. For API schema inspect `http://127.0.0.1:8000/docs`.
- Dashboard/Results read actual values from `/api/datasets`, `/api/models`, `/api/experiments` and `GET /api/experiments/{id}`. UI does not invent analytics metrics.
