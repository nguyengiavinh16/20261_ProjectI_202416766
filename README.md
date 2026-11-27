<!-- README hướng dẫn bắt đầu dự án, chọn entrypoint, kiểm thử, tùy biến model, giới hạn bảo mật.
     Đọc file này trước khi sửa backend hoặc frontend. -->
# Configurable ML Studio — Source code đầy đủ để phát triển tiếp

**Mục tiêu:** Từ pipeline Rossmann/LSTM + tối ưu tồn kho thành bộ mã nguồn **không phụ thuộc dataset cố định**, người dùng tự chọn cột, task, model, hyperparameters, và có thể **bật/tắt hai bước tối ưu hóa độc lập**. Có CLI để học và kiểm thử trước khi triển khai web.

> **Phạm vi đúng:** Đây là **codebase MVP viết mới theo yêu cầu**, chưa phải bản copy/tích hợp tự động từng hàm trong repo cũ. Các thuật toán LSTM và inventory được hiện thực lại theo cùng ý tưởng và có điểm tích hợp rõ ràng. Cần đối chiếu thuật toán, dữ liệu, metric, nghiệp vụ gốc trước khi dùng làm số liệu báo cáo chính thức.

**Giáo trình lý thuyết đi kèm:** mở `docs/Giao_trinh_React_TypeScript_Docker.html` bằng Chrome/Edge để học HTTP, TypeScript, React, Docker trước khi đọc source.

## 1. Những gì đã có

| Thành phần | Đã có trong mã nguồn | Giới hạn cần biết |
|---|---|---|
| Dataset | CSV/XLSX upload, metadata, preview, chọn cột; chọn nhóm như `Store=1` | Mặc định 20 MB; phải kiểm tra chất lượng dữ liệu |
| Task | `tabular_regression`, `time_series_forecasting` | Chưa có classification/multi-series đồng thời |
| Tabular models | Ridge, Random Forest, Extra Trees | Numeric/categorical imputation + one-hot train-only |
| Forecast models | Naive, Seasonal Naive, Moving Average, PyTorch LSTM | LSTM forecast theo windows từ quá khứ đã biết |
| Model parameters | Mỗi plugin có `ModelSpec` / defaults / ranges / search candidates | Params model được hiển thị động qua API |
| Hyperparameter search | Bật/tắt Random Search theo validation MAE | Không phải Bayesian/Optuna; tối đa 30 trials |
| **Inventory optimization** | Bật/tắt độc lập; residual bootstrap + Q-grid search | Chỉ có ý nghĩa khi demand đo bằng **units** hoặc quy đổi đáng tin |
| Experiment tracking | SQLite, job ID/progress, JSON config/result, CSV dự báo, artifact model | Worker một tiến trình; chưa có Redis/Celery |
| Frontend | React + TypeScript, form động, biểu đồ Recharts, tải artifacts | Chưa có đăng nhập, phân quyền, hoặc môi trường public |
| Docker | Docker Compose frontend Nginx + backend FastAPI + volume | Docker là lựa chọn sau cùng; không bắt buộc để viết code |
| CLI | Đọc YAML config và chạy ML trực tiếp không cần web | Phù hợp nhất khi mới phát triển thuật toán |

## 2. Cách chạy nhanh — nên bắt đầu bằng CLI trước

Cần **Python 3.11 (khuyến nghị)** và Git. Trên Windows PowerShell:

```powershell
# Giải nén zip rồi mở terminal ở thư mục configurable-ml-studio
cd configurable-ml-studio
py -3.11 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend/requirements.txt
python -m pip install -r backend/requirements-dev.txt
# Muốn chạy LSTM: cài torch riêng, CPU/GPU theo docs PyTorch.
python -m pip install -r backend/requirements-lstm.txt

python scripts/generate_demo_data.py
cd backend
python -m app.cli --list-models
python -m app.cli --data ../samples/demo_demand.csv --config ../configs/forecast_baseline.yaml
python -m app.cli --data ../samples/demo_demand.csv --config ../configs/forecast_lstm.yaml
python -m pytest tests -q
```

Trên macOS/Linux, dùng `python3.11 -m venv .venv` và `source .venv/bin/activate`. Khi chạy CLI, kết quả nằm ở `backend/runtime_data/experiments/<job-id>/`.

**Tập trung tùy chỉnh trước:** mở `configs/forecast_lstm.yaml`, thử `hidden_size: 64`, `num_layers: 3`, `lookback: 14`, `horizon: 2`, `epochs: 8`; chạy lại và so sánh metrics. Đổi `inventory.enabled` từ `false` sang `true` nếu target là **UnitsSold**.

## 3. Chạy backend và frontend cục bộ (không cần Docker)

### Terminal A: FastAPI

```powershell
cd configurable-ml-studio
.\.venv\Scripts\Activate.ps1
cd backend
uvicorn app.main:app --reload --port 8000
```

Vào `http://127.0.0.1:8000/docs` để xem API Swagger. Nếu không cần React, bạn có thể thử upload file và POST config trong docs hoặc chạy smoke test:

```powershell
# Terminal khác ở thư mục gốc, đã bật venv:
python scripts/smoke_test.py
```

### Terminal B: React + TypeScript

Cần **Node.js >=20.19 hoặc >=22.12** (khuyến nghị Node 22 LTS phù hợp với Vite). Nếu Node quá cũ, cập nhật trước.

```powershell
cd configurable-ml-studio\frontend
npm install
npm run dev
```

Mở `http://localhost:5173`. Vite proxy `/api` sang FastAPI `http://127.0.0.1:8000`. Nếu API chưa chạy, form báo lỗi kết nối.

Kiểm tra compile TypeScript và bundle:

```powershell
npm run build
```

## 4. Chạy Docker khi đã lập trình xong

```powershell
# Docker Desktop + WSL2 phải hoạt động trước:
docker version
docker compose version
# Từ thư mục gốc:
docker compose up --build
```

Mở `http://localhost:8080`. Backend không mở cổng trực tiếp ra ngoài; Nginx proxy `/api`. Volume Docker `ml_studio_data` giữ dữ liệu thí nghiệm. Tắt: `docker compose down` (không dùng `-v` nếu muốn giữ dữ liệu).

## 5. Cấu trúc thư mục và nơi cần sửa

```text
configurable-ml-studio/
├── README.md                       # Hướng dẫn toàn dự án
├── ARCHITECTURE.md                 # Quy trình/chống leakage/giới hạn
├── CHANGELOG_NOTES.md              # Những gì còn thiếu / lộ trình
├── compose.yaml                    # Docker Compose
├── configs/
│   ├── forecast_baseline.yaml      # Config baseline + inventory
│   ├── forecast_lstm.yaml          # Config LSTM dễ sửa
│   ├── tabular_ridge.yaml          # Config Ridge + hyperparam search
│   └── rossmann_store1.example.yaml# Mapping cụ thể từ Rossmann
├── scripts/
│   ├── generate_demo_data.py       # CSV giả lập (chỉ để test)
│   └── smoke_test.py               # Test endpoint thật
├── samples/demo_demand.csv         # Dataset DEMO, không phải dataset cố định
├── backend/
│   ├── requirements*.txt           # Python dependencies
│   ├── Dockerfile
│   ├── app/
│   │   ├── main.py                 # FastAPI startup / lifecycle
│   │   ├── api/routes.py           # HTTP endpoints
│   │   ├── cli.py                  # Chạy không cần web
│   │   ├── config.py               # Env/settings
│   │   ├── schemas.py              # Data/model configuration contract
│   │   ├── data_store.py           # Upload, metadata, dataframe loading
│   │   ├── job_store.py            # SQLite experiment jobs
│   │   ├── worker.py               # ThreadPool executor
│   │   ├── models/
│   │   │   ├── registry.py         # Auto register/metadata/validation
│   │   │   ├── tabular.py          # Ridge/RandomForest
│   │   │   ├── extra_trees.py      # Plugin demo - thêm model không sửa API
│   │   │   ├── baselines.py        # Naive, Seasonal Naive, MA
│   │   │   └── lstm.py             # Kiến trúc & huấn luyện LSTM
│   │   └── pipeline/
│   │       ├── common.py           # Validate column, group, time
│   │       ├── tabular.py          # Train/val/test + preprocessing
│   │       ├── timeseries.py       # Chronological split + windows
│   │       ├── search.py           # Hyperparameter search
│   │       ├── inventory.py        # Demand -> order quantity Q
│   │       ├── metrics.py          # MAE/RMSE/R²/WAPE
│   │       └── engine.py           # Orchestration ML workflow
│   └── tests/                      # Pytest core + API tests
├── frontend/
│   ├── package.json                # npm dependencies
│   ├── vite.config.ts              # Proxy dev
│   ├── tsconfig.json               # TS type checking
│   ├── Dockerfile / nginx.conf     # Build & serve
│   ├── index.html
│   └── src/
│       ├── types.ts                # API type contracts
│       ├── api/client.ts           # Fetch API duy nhất
│       ├── App.tsx                  # React orchestration
│       ├── components/
│       │   ├── DatasetPanel.tsx
│       │   ├── ExperimentForm.tsx
│       │   ├── RunPanel.tsx
│       │   └── ResultPanel.tsx
│       ├── main.tsx
│       └── styles.css
└── docs/
    ├── Giao_trinh_React_TypeScript_Docker.html # Tài liệu học chi tiết
    ├── ADD_MODEL.md                # Thêm model/param vào registry
    ├── API_CONTRACT.md             # API request/response
    └── MIGRATE_OLD_REPO.md         # Gắn dự án Rossmann cũ
```

## 6. Cách thay model/cấu hình mà ít sửa nhất

- **Đổi model đã có:** chỉ thay `model_key` và `model_params` trong YAML hoặc form React.
- **Đổi LSTM:** mở `backend/app/models/lstm.py`, sửa `ForecastNet` hoặc `MODEL_SPEC.params`. UI tự render tham số khai báo mới.
- **Thêm model hồi quy:** copy `models/extra_trees.py` thành file mới (ví dụ `models/my_model.py`), đăng ký `@register_model(...)`; không cần sửa router/frontend/registry.
- **Thay baseline forecasting:** sửa/copy callable `models/baselines.py`.
- **Tối ưu hyperparams:** sửa các `search_values` trong spec; sửa thuật toán tìm kiếm tại `pipeline/search.py`.
- **Tối ưu tồn kho:** chỉ sửa `pipeline/inventory.py` (cost/sampling/grid) và thêm field trong `schemas.InventoryOptions` nếu cần.
- **Tiền xử lý/định nghĩa chuỗi:** `pipeline/timeseries.py`; muốn chia train 70/15/15 thay config, không thay code.
- **Kết quả/metrics:** `pipeline/metrics.py`, `pipeline/engine.py`; cập nhật `frontend/src/types.ts` nếu thay JSON.
- **UI:** `frontend/src/components/*`, CSS trong `styles.css`.

Đọc chi tiết `docs/ADD_MODEL.md` và `docs/MIGRATE_OLD_REPO.md` trước khi sửa những thành phần lõi.

## 7. Quy trình sử dụng trên UI

1. Upload CSV/XLSX và xem preview/cột trống.
2. Chọn `tabular_regression` hoặc `time_series_forecasting`.
3. Chọn target, features. Với chuỗi thời gian, thêm `time_column`, group filter nếu có Store/ID; thiết lập `lookback/horizon`.
4. Chọn một model tương thích task. Input tham số được sinh tự động từ Python registry.
5. (Tùy chọn) bật `Tìm siêu tham số tự động`: random search bằng **validation**.
6. (Tùy chọn) bật `Tối ưu tồn kho`: từ forecast và validation residuals, **không dùng test để chọn Q**.
7. Nhấn chạy; theo dõi job; đọc MAE/RMSE/WAPE, biểu đồ, chi phí tồn kho và tải model/config/predictions.

## 8. Lưu ý kỹ thuật và an toàn

- Chưa có auth, rate limit, multi-user isolation, antivirus, async distributed queue; **chỉ dùng nội bộ máy cá nhân / mạng tin cậy**, không public.
- Các mô hình hiện là **hồi quy/dự báo**, chưa hỗ trợ classification/text/image.
- Với nhiều series chung `Date` (nhiều Store), chọn group hoặc chuẩn bị một series duy nhất; duplicate timestamps trong một series sẽ bị báo lỗi.
- Time-series evaluation hiện là **rolling forecasting với quá khứ thực được cập nhật**, không phải dự đoán nhiều ngày chưa có quan sát. `horizon` thay vị trí target, không tạo lịch dự báo tương lai tự động.
- Sales là doanh thu, không đồng nghĩa số lượng hàng. Chỉ dùng inventory units khi target là số lượng thực; nếu là tiền cần unit_price có căn cứ.
- Chỉ load model artifact tin cậy do chính hệ thống tạo; `.joblib` và PyTorch checkpoint có thể không an toàn khi nhận từ người lạ.
- `--reload` chỉ dùng khi phát triển; job đang chạy sẽ lỗi khi process restart.
- Docker PyTorch CPU khá nặng; muốn CUDA, cài phiên bản PyTorch theo hướng dẫn chính thức.

## 9. Kiểm thử trước khi phát hành

```powershell
# Từ backend (trong venv):
python -m pytest tests -q
# Từ frontend (sau npm install):
npm run build
# Thử API từ root (backend đã khởi động):
python scripts/smoke_test.py
```

**Nếu chỉ cần nghiên cứu thuật toán lúc này:** sử dụng `configs/*.yaml` và `python -m app.cli` đã đủ, không cần bật Docker/React.
