<!-- Nhật ký thiết kế và các bước ưu tiên cho phiên bản tiếp theo; không phải code đang chạy. -->
# Thiết kế hiện tại và công việc tiếp theo

## Đã hiện thực

1. Dataset ingestion CSV/XLSX + metadata; one-group chronological forecasting hoặc tabular regression.
2. Registry model động + params defaults/range/search, thêm plugin không sửa React.
3. Ridge, RandomForest, ExtraTrees, Naive, SeasonalNaive, MovingAverage, PyTorch LSTM.
4. Hyperparameter Search **tùy chọn** (random search validation MAE).
5. Inventory Optimization **tùy chọn** (bootstrap residual validation + integer grid).
6. FastAPI, SQLite Jobs, ThreadPoolExecutor, artifacts; React+TS UI, Nginx/Docker Compose.
7. CLI YAML không cần server, Python tests, smoke test và CSV dữ liệu giả lập.

## Chưa tích hợp trực tiếp code gốc từ zip dự án

Repo Rossmann/Inventory trước đây không được gắn trực tiếp vào tiến trình tạo source code này. Pipeline và model trong bundle là **bản hiện thực độc lập**. Để đồng nhất số liệu báo cáo/dự báo, đối chiếu và chuyển từng hàm cũ theo `docs/MIGRATE_OLD_REPO.md`.

## Gợi ý thứ tự phát triển tiếp

1. Kiểm thử frontend thực sự trên máy có npm: `npm install && npm run build`.
2. Nối code LSTM+inventory cũ, test từng trường hợp Rossmann.
3. Thêm module feature engineering configurable cho lag, rolling, calendar.
4. Thêm metrics theo chuỗi/store và so sánh model ở cùng test split.
5. Bổ sung regression validation, chống leakage và API inference cho model lưu.
6. Nếu triển khai cho nhiều người: auth, object storage, Redis queue, Celery, sandbox.
