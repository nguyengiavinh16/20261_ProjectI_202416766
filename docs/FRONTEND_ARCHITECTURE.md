# Giao diện React/TypeScript: kiến trúc và cách mở rộng

## 1. Các lớp chính

- `src/app/router.tsx`: hash router, giữ URL và Back/Forward ngay cả khi chạy qua Nginx.
- `src/app/StudioContext.tsx`: state chung datasets, models, jobs, API connectivity; polling job theo settings.
- `src/layouts/DashboardLayout.tsx`: sidebar/topbar/mobile nav, cấu trúc giao diện chung.
- `src/pages/*`: các màn hình độc lập.
- `src/features/experiments/config.ts`: ExperimentConfig mặc định và frontend validation.
- `src/features/experiments/WizardSteps.tsx`: form theo 5 bước chuẩn bị, không chứa logic training.
- `src/pages/WizardPage.tsx`: tạo và lưu bản nháp localStorage, gửi job, hiện results.
- `src/features/models/DynamicParameterForm.tsx`: form tham số từ Python ModelSpec.
- `src/features/results/ExperimentResults.tsx`: biểu đồ, metrics, artifacts lấy từ API.
- `src/services/api.ts`: fetch wrapper duy nhất; tất cả URL bắt đầu `/api`.
- `src/types.ts`: TypeScript contract; khi API response thay đổi cần cập nhật.
- `src/styles/app.css`: design tokens, responsive breakpoints và dark theme.

## 2. Thêm model mới

Xem `docs/ADD_MODEL.md` để đăng ký `ModelSpec` và adapter trong `backend/app/models/`. Backend có auto-discovery, frontend sẽ có card model và form parameters tương ứng. Không sửa danh sách model trong React. Nếu model yêu cầu task mới ngoài time_series_forecasting/tabular_regression, cần mở rộng full pipeline/schema và type Task.

## 3. Thêm trường experiment mới

1. Thêm field/validation trong `backend/app/schemas.py`.
2. Nếu field thuộc `model_params`, **không** sửa ExperimentConfig: chỉ thêm `ParamSpec` của model.
3. Nếu field toàn cục, cập nhật `frontend/src/types.ts` và `frontend/src/features/experiments/config.ts`.
4. Thêm điều khiển ở `features/experiments/WizardSteps.tsx`.
5. Bổ sung test trong `backend/tests/` và `npm run build`.

## 4. Vì sao chọn hash router?

Mục tiêu là tránh thêm thư viện định tuyến và cấu hình server: `#/experiments/<id>`, `#/wizard?dataset=<id>`, `#/results/<id>` luôn được browser xử lý. Có thể thay bằng react-router-dom sau này mà không ảnh hưởng Backend API.

## 5. Tái lập thí nghiệm

Job ID được backend tạo. Config và artifacts lưu server. Bản nháp localStorage **chỉ dành cho người dùng đang cấu hình**, không phải dữ liệu đáng tin. Tên experiment được lưu trong `ExperimentRequest.name`; chỉ đặt tên để phân biệt, không làm thay đổi training logic.

## 6. Kiểm tra trước khi nhận UI là hoàn thành

- `npm install`, `npm run build` không có lỗi.
- Upload CSV rồi chọn target/time/features và model.
- Có thể chạy 1 baseline với optimization OFF rồi xem Results.
- Có thể bật Random Search hoặc Inventory khi task hợp lệ, chạy tiếp.
- Reload web không mất danh sách dataset/jobs do backend lưu.
- Dark theme, sidebar mobile, kết nối offline và thông báo lỗi hoạt động.
- `python -m pytest tests -q` ở backend pass.
