# Hướng dẫn sử dụng ML Studio v2 — Dashboard + Step-by-step Wizard

## A. Bản chất luồng hoạt động

ML Studio tách **người dùng** khỏi code Python. Người dùng tải một CSV/XLSX lên, chọn target/features, chọn model và thông số; frontend gửi JSON qua `/api/experiments`. Python thực hiện `run_experiment()` trong worker, ghi trạng thái vào SQLite và metrics/CSV/model vào `runtime_data/experiments/<job-id>/`.

Frontend **không** tự train model. React chỉ làm giao diện; TypeScript định nghĩa dữ liệu API để tránh sai tên field.

## B. Mỗi trang dùng để làm gì?

1. **Overview**: số lượng dataset/model/job; nếu chưa có dataset thì không có demo KPIs giả. Nút `New Experiment` dẫn đến wizard.
2. **Datasets**: upload CSV/Excel, xem sample 12 dòng, loại dữ liệu, missing values. Chọn dataset và bấm `Use in experiment`. Nếu dataset liên kết với experiment, nút delete bị khóa.
3. **Models**: xem tất cả model do Python registry công bố qua `/api/models`. Khi chọn một model, schema hyperparameters và mặc định hiện ra. Bấm `Use this model` để mở wizard với model đó.
4. **Experiments**: xem lịch sử SQLite, filter status, xem progress/errors, clone configuration để tái sử dụng.
5. **Results**: chọn job completed, xem metrics, biểu đồ dự báo/training, tải artifacts, chọn experiment thứ hai để so sánh. Tránh so MAE giữa 2 dataset/target khác nhau.
6. **Settings**: theme, tốc độ polling (1.5/2.5/5 giây), tình trạng API. Đây là settings của frontend, không phải cấu hình thuật toán ML.

## C. Wizard 6 bước

**Bước 1 — Dataset:** Chọn dataset đã upload hoặc kéo-thả file mới. Dataset được lưu server và trả về UUID.

**Bước 2 — Prepare Data:** Chọn một trong hai task được hỗ trợ (`tabular_regression`, `time_series_forecasting`), target **numeric**, các feature có sẵn tại thời điểm dự báo. Với time series chọn time column, group nếu có nhiều chuỗi, lookback và horizon. Validation/test ratio dùng để đánh giá; preprocessing được fit chỉ bằng train để giảm data leakage.

**Bước 3 — Choose Model:** Các model tương thích task hiển thị. Tham số được tạo tự động từ `ParamSpec` ở `backend/app/models/`. Muốn đổi hidden_size, num_layers, learning_rate thì chỉ chỉnh form; muốn đổi kiến trúc thì sửa `backend/app/models/lstm.py`.

**Bước 4 — Optimization:** Bật/tắt hai lựa chọn độc lập. Hyperparameter Optimization (Random Search) chỉ chọn tham số dựa trên validation. Inventory Optimization chỉ hỗ trợ time series, có điều kiện về demand units, holding_cost/stockout_cost. Khi tắt cả hai, workflow vẫn huấn luyện/dự báo bình thường.

**Bước 5 — Review & Run:** Đặt tên experiment và rà soát cấu hình, có thể tải/copy JSON. Nút `Run experiment` gửi JSON một lần; API trả job ID. Không tạo job giả.

**Bước 6 — Results:** Job status (queued/running/completed/failed) được poll từ API. Hoàn thành thì hiển thị metrics/chart/CSV download. Khi fail, xem thông báo lỗi do backend cung cấp. Có thể mở trang Results/Experiments chi tiết để kiểm tra.

## D. Cách đọc kết quả

- MAE: độ lệch tuyệt đối trung bình, thấp hơn thường tốt hơn **trên cùng mục tiêu và tập đánh giá**.
- RMSE: nhạy với sai số lớn.
- WAPE: tổng sai số tuyệt đối chia tổng độ lớn target, lưu ý khi target gần bằng 0.
- R²: chỉ tiêu bổ sung cho hồi quy, có thể âm.
- Validation metrics: dùng để chọn model/tham số.
- Test metrics: holdout cuối; không dùng để tuning.
- Actual vs Predicted: biểu đồ lấy **preview** từ kết quả thật, CSV chứa dự báo đầy đủ.
- LSTM training chart: chỉ có nếu model có training_history.
- Inventory: chỉ ý nghĩa khi target là demand units hoặc quy đổi doanh thu đáng tin.

## E. Những mục không nằm trong MVP này

- Đăng nhập, nhiều người dùng, phân quyền, tổ chức/thư mục nhóm.
- Theo dõi streaming, Redis/Celery, resume job sau restart.
- Dự đoán tương lai trên dataset mới bằng model đã train mà không retrain: cần endpoint inference và UI riêng.
- Phân loại ảnh/NLP, AutoML toàn diện, Bayesian Optimization.
- Public production với TLS, quota, audit log, backup, chống tấn công upload.

## F. Nếu web của bạn chỉ hiện Swagger hoặc trang trắng

- Nếu thấy `/docs` với `GET /api/...`, bạn đang mở **backend** (cổng 8000), không phải React app.
- Đảm bảo terminal backend vẫn chạy; mở terminal thứ hai, `cd frontend; npm install; npm run dev`.
- Mở địa chỉ Vite báo, thường là `http://localhost:5173`.
- Nếu UI trắng, mở DevTools Console và chạy `npm run build` để có lỗi compile.
- Nếu hiển thị `Backend offline`, kiểm tra `http://127.0.0.1:8000/api/health` và `frontend/vite.config.ts` proxy.
- Nếu LSTM lỗi thiếu PyTorch, cài `backend/requirements-lstm.txt` vào đúng `.venv`.
