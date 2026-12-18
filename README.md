# ML Studio v2 — Dashboard + Step-by-step Wizard

> Mã nguồn hoàn chỉnh để **phát triển và chạy thử trên máy cá nhân**: giao diện React/TypeScript nhiều trang, FastAPI, Python ML Registry, quản lý dữ liệu và experiments, Random Search, tối ưu tồn kho và Docker Compose. **Chưa triển khai lên Internet hoặc đóng thành .exe.**

## 1. Bạn đang nhận được gì?

- **Dashboard**: số datasets, models, experiments, completed và hoạt động gần đây lấy từ API thật.
- **Datasets**: kéo-thả CSV/XLSX, chọn, preview dữ liệu, dtype, missing values, sử dụng trong Wizard. Chỉ xóa dataset không được experiment tham chiếu.
- **Models**: catalogue model Python và mô tả hyperparameters tự động, không hard-code trong React.
- **Experiments**: lịch sử SQLite, tìm kiếm/lọc status, mở job, xem progress, clone config.
- **Results**: validation/test metrics, biểu đồ Actual vs Predicted, training history LSTM, inventory, Random Search và tải artifacts; so sánh 2 experiment có cảnh báo khác dataset/target.
- **Settings**: dark/light theme, polling interval, API status, link tài liệu.
- **New Experiment**: Wizard 6 bước **Dataset → Prepare → Model → Optimize → Review & Run → Results**.

Đây là hệ thống **hồi quy và dự báo chuỗi thời gian**. Chưa hỗ trợ chung tất cả loại dữ liệu (ảnh, NLP, classification), chưa có authentication, multi-user permissions hoặc task queue phân tán.

## 2. Mở đúng thư mục trong VS Code

Giải nén ZIP, chọn **File → Open Folder** và mở thư mục chứa `frontend/`, `backend/`, `compose.yaml` và `README.md` (không mở riêng `backend/` nếu muốn chạy cả hệ thống).

Cần: **Python 3.11** và **Node.js 22.12+** (hoặc Node 20.19+) cùng npm. Docker Desktop chỉ cần khi muốn đóng gói container. Có kết nối Internet khi cài packages.

### Cách chạy trên Windows (PowerShell VS Code)

Nếu Python đã có trong PATH:

**Terminal 1 — backend** (từ thư mục gốc):

```powershell
# Lần đầu: tạo virtual environment + cài backend
$env:PYTHONUTF8 = '1'
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
# Nếu muốn dùng LSTM:
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-lstm.txt

cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

**Terminal 2 — frontend** (từ thư mục gốc):

```powershell
cd frontend
npm install
npm run dev
```

- Web: **http://localhost:5173**
- FastAPI Swagger: **http://127.0.0.1:8000/docs**
- Backend health: **http://127.0.0.1:8000/api/health**

> **Quan trọng:** `http://127.0.0.1:8000/docs` là API Swagger, **không phải** trang Dashboard. Giao diện thật là `http://localhost:5173` khi dùng Vite, hoặc `http://localhost:8080` khi dùng Docker.

PowerShell scripts có sẵn trong `scripts/windows/`:

```powershell
# Có thể chạy với ExecutionPolicy Bypass chỉ cho lệnh này:
powershell -ExecutionPolicy Bypass -File .\scripts\windows\setup.ps1 -WithLstm
powershell -ExecutionPolicy Bypass -File .\scripts\windows\backend.ps1
# Mở terminal thứ hai:
powershell -ExecutionPolicy Bypass -File .\scripts\windows\frontend.ps1
```

Nếu bạn đã có `.venv`, không cần tạo lại. Cũng không cần `Activate.ps1`: sử dụng trực tiếp `.venv\Scripts\python.exe` giúp tránh lỗi PATH/ExecutionPolicy.

### 3. Test Backend / Frontend

```powershell
cd backend
..\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
..\.venv\Scripts\python.exe -m pytest tests -q

# Terminal khác:
cd frontend
npm run build
```

### 4. Dataset mẫu để thử ngay

```powershell
# Từ thư mục gốc:
.\.venv\Scripts\python.exe scripts/generate_demo_data.py
```

Trong Dashboard mở **Datasets → Upload**, chọn `samples/demo_demand.csv`. Tạo New Experiment và chọn các cột từ file. Có thể thử model baseline trước; LSTM yêu cầu PyTorch và nhiều thời gian hơn. Nếu dữ liệu có nhiều chuỗi Store/SKU, chọn group và group value để tạo một chuỗi.

### 5. Chạy bằng Docker (sau khi local dev thành công)

```powershell
docker compose up --build
```

Mở **http://localhost:8080**. Container frontend Nginx proxy `/api` tới FastAPI. Dữ liệu thí nghiệm lưu trong named volume `ml_studio_data`. Dừng bằng `docker compose down`; **đừng dùng `-v` nếu muốn giữ dataset/jobs**. Docker sẽ tải image phụ thuộc internet và bản có PyTorch khá nặng.

## 6. Thay model/hyperparameters mà không sửa UI

| Mục tiêu | File cần thay |
|---|---|
| Dùng model khác đã có | Chọn trên Wizard hoặc đổi `model_key` trong `configs/*.yaml` |
| Thay giá trị LSTM epochs, hidden_size, layers | Form Model hoặc `configs/forecast_lstm.yaml` |
| Thay cấu trúc LSTM | `backend/app/models/lstm.py` |
| Thêm model mới | Thêm file Python có `@register_model(ModelSpec(...))` trong `backend/app/models/` |
| Thêm hyperparameter UI mới | Khai báo `ParamSpec` trong `ModelSpec` của Python; UI tự tạo form |
| Đổi thuật toán tìm tham số | `backend/app/pipeline/search.py` |
| Đổi thuật toán tối ưu tồn kho | `backend/app/pipeline/inventory.py` |
| Thêm metric / biểu đồ | `backend/app/pipeline/metrics.py` và `frontend/src/features/results/` |
| Thay look & feel | `frontend/src/styles/app.css` |

Hướng dẫn chi tiết ở **`docs/ADD_MODEL.md`** và **`docs/APP_WALKTHROUGH.md`**.

## 7. Cấu trúc mới

```text
configurable-ml-studio/
├── backend/                  # API, DB, worker, model registry, pipelines, tests
├── frontend/
│   ├── src/app/              # App router + React context
│   ├── src/layouts/          # Sidebar/topbar
│   ├── src/pages/            # Dashboard, Datasets, Models, Experiments, Wizard, Results, Settings
│   ├── src/features/         # Dataset upload/preview, model params, wizard config, chart/results
│   ├── src/components/ui/    # UI elements dùng chung
│   ├── src/services/         # HTTP API client
│   ├── src/styles/           # Design system responsive/dark mode
│   ├── Dockerfile
│   └── nginx.conf
├── configs/                  # YAML experiments mẫu
├── scripts/windows/          # Cài/chạy/test cho PowerShell
├── samples/                  # Demo data
├── docs/                     # Hướng dẫn sử dụng, kiến trúc, migrate repo cũ
└── compose.yaml
```

## 8. Lưu ý kỹ thuật

- Browser chỉ gửi config; backend **quyết định** validation, preprocessing, train/test split, training và optimization.
- Time series: dùng train-only preprocessing, validation tuning và holdout test; xem `ARCHITECTURE.md`.
- Upload giới hạn mặc định **CSV 100 MB**, **Excel (.xlsx) 20 MB**, dữ liệu **10–500.000 dòng**; nếu thay giới hạn phải cân nhắc memory/CPU.
- Nếu gặp `UnicodeDecodeError: cp1252` khi pip đọc requirements, đảm bảo file UTF-8 và thử `$env:PYTHONUTF8='1'` trước khi cài.
- Backend worker là ThreadPool trong một tiến trình, không hỗ trợ tự resume khi restart, không phù hợp public production.
- Dữ liệu mô hình dự đoán **không tự động triển khai API inference** cho user cuối. Phần này cần thiết kế thêm nếu muốn dùng model đã train để dự đoán trên file mới mà không train lại.
- Dự án không có auth/TLS/tenant isolation/virus scanning; **không public trực tiếp lên Internet**.

## 9. Kiểm thử ở môi trường tạo source

- Python backend tests: **11/11 passed** (bao gồm upload → job → download và bảo vệ dataset được sử dụng).
- Frontend: **24 file TS/TSX được kiểm tra cú pháp bằng TypeScript parser, không có lỗi cú pháp**; `npm install` trong môi trường tạo ZIP bị timeout, nên **chưa xác minh `npm run build` thực sự thành công**. Trên máy của bạn, bắt buộc chạy `npm install` và `npm run build`; gửi log nếu gặp lỗi để sửa.

---

Tài liệu này áp dụng cho mã nguồn mới **ML Studio v2 — Dashboard + Wizard**, được nâng cấp từ ZIP gốc. Nếu đã có dự án cũ đang chạy, nên lưu một bản backup rồi giải nén ZIP mới vào thư mục riêng để tránh mất dữ liệu `runtime_data/`.
