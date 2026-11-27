<!-- Tổng hợp kiến trúc lớp, dữ liệu, validation, bảo mật, giới hạn worker và cách mở rộng.
     Dùng khi review code hoặc lập kế hoạch triển khai thật. -->
# Architecture & Data Flow

## 1. Kiến trúc

```mermaid
flowchart TB
  U[User] --> R[React/TypeScript UI]
  R -->|multipart + JSON| API[FastAPI /api]
  API --> DS[DatasetStore CSV/XLSX]
  API --> JS[SQLite JobStore]
  API --> W[ThreadPool Worker]
  W --> E[Experiment Engine]
  E --> S[Schema, split, preprocess]
  S --> M[Dynamic Model Registry]
  M --> H{Hyperparameter search?}
  H -->|Yes| V[Random Search on validation]
  H -->|No| F[Fit selected params]
  V --> P[Test predictions]
  F --> P
  P --> I{Inventory enabled?}
  I -->|Yes| Q[Validation residual bootstrap and Q-grid]
  I -->|No| A[Artifacts and metrics]
  Q --> A
  A --> JS
  JS -->|Poll GET| R
```

## 2. Cấu trúc đầu vào và xử lý

- **Dataset:** `id`, filename, dataframe schema, preview, file storage. Không có dataset hard-code.
- **Task:** `tabular_regression` (random split, Ridge/RF/ExtraTrees) hoặc `time_series_forecasting` (chronological, Naive/Seasonal/MA/LSTM).
- **Experiment:** dataset_id + config version + task + model_key + model_params + search options + inventory options + seed.
- **Model Plugin:** `ModelSpec` metadata + callable builder/trainer, tự import trong models folder.
- **Result:** validation/test metrics, search trials, training history, prediction preview, inventory summary, artifacts.

## 3. Chuỗi dữ liệu: tính toán index

Giả sử `lookback=L`, `horizon=H` và target index `j` (0-based). Cửa sổ input gồm các dòng:

`j - H - L + 1, ..., j - H` (L dòng), nhãn `y[j]`.

Với `H=1, L=30`, input `j-30..j-1`, label `j`. `H=7` thì input kết thúc tại `j-7`. Các feature ở input chỉ là lịch sử đã biết. Train/validation/test tách theo **target index**, nghĩa là đầu validation/test có thể dùng các quan sát lịch sử thuộc split trước để dự báo rolling. Không được fit scaler trên val/test: chỉ fit `ColumnTransformer` và `StandardScaler` trên phần train.

**LSTM khác tabular:** LSTM train trên train và lấy checkpoint có validation MSE nhỏ nhất; hiện chưa refit train+val. Tabular search trên train/val, sau đó refit train+val trước test.

## 4. Hai nhánh tối ưu độc lập

**A. Hyperparameter search** (trước đánh giá test): chọn params bằng `validation.MAE`. Số thử trong request; các search candidates ở ModelSpec. Nếu `enabled=false`, chạy **đúng params** nhập (cộng default hợp lệ). Tính test metrics sau khi chọn; không dùng nhãn test để chọn params.

**B. Inventory optimization** (sau forecast): chỉ hỗ trợ chuỗi thời gian. Với forecast test `ŷ`, residuals của validation `e_i = y_val_i - ŷ_val_i`, bootstrap kịch bản demand `max(0, ŷ+e*)`. Grid search chọn `Q` tối thiểu expected `holding * max(Q-D,0) + stockout * max(D-Q,0)`. **Không dùng `y_test` khi chọn Q**; realized holding/stockout cost trên test được tính sau đó để đánh giá.

## 5. Dữ liệu/đánh giá cần cảnh giác

- Với dataset có group (Store/Shop/Product), chọn `group_column + group_value` để còn **một time series**. Nếu cần multi-series, thêm group-aware split và model architecture phù hợp.
- Numeric target không được thiếu; feature có thể thiếu vì imputer fit train-only.
- Object/categorical được one-hot với `handle_unknown='ignore'`; với categories nhiều giá trị cần giới hạn cardinality hoặc embedding.
- `StateHoliday` từ Rossmann có thể dạng `0,a,b,c`; hệ thống hỗ trợ encode categorical.
- `Customers` ở Rossmann thường không biết trước ngày dự báo nên tránh dùng làm feature.
- `Sales` là revenue, muốn inventory target là units cần `unit_price` hợp lệ; không tự coi tiền là units.
- WAPE được báo `None` khi tổng |actual|=0, tránh chia cho 0.
- `test_size` và `validation_size` là tỷ lệ **trên toàn dataset** (không phải trên phần train còn lại).

## 6. Sơ đồ lưu trữ và lifecycle job

```
backend/runtime_data/
  datasets/<uuid>/source.csv|xlsx
  datasets/<uuid>/meta.json
  experiments/<uuid>/config.json
  experiments/<uuid>/result.json
  experiments/<uuid>/predictions.csv
  experiments/<uuid>/model.joblib       # sklearn
  experiments/<uuid>/model.pt           # PyTorch LSTM
  experiments/<uuid>/preprocessing.joblib
  studio.sqlite3
```

Worker cục bộ không tự resume sau restart, nên JobStore đánh dấu queued/running cũ thành failed để tránh treo. Trước khi mở public cần authentication/authorization, queue distributed, quotas, rate limiting, virus scans, data retention, resource isolation, audit logs và xử lý file untrusted.

## 7. Những gì chưa hỗ trợ trong MVP

- Classification, forecasting đa chuỗi cùng lúc, inference API cho model đã lưu, dự báo tương lai hoàn toàn chưa có labels, giải quyết inventory lead-time/multi-SKU/stock capacity.
- Khôi phục job đang chạy sau restart, GPU scheduling, nhiều tenant, đăng nhập, production observability.
- Bayesian optimization/Optuna, automatic model comparison, pipeline version migration, model registry artifact warehouse.

Các tính năng này đều có điểm mở rộng mà không cần viết lại toàn bộ framework.
