# ML Studio v2 — Notes

## Đã nâng cấp từ v1

- Thay màn hình đơn bằng ứng dụng nhiều trang: Dashboard, Datasets, Models, Experiments, Results, Settings.
- Thêm Wizard 6 bước có validation theo từng bước, local draft và clone config từ lịch sử.
- Thêm UI kéo-thả dữ liệu, preview/schema/nulls, model catalogue và dynamic hyperparameter form.
- Thêm kết quả actual/predicted, LSTM loss, random-search history, inventory và artifact links.
- Thêm so sánh 2 experiments với cảnh báo dataset/target khác nhau.
- Backend bổ sung `ExperimentRequest.name` và API DELETE /api/datasets/{id} (chỉ xóa file không được experiment dùng).
- Thêm PowerShell scripts setup/backend/frontend/test; sửa comment requirements thành ASCII để hạn chế pip cp1252.
- Bổ sung docs/APP_WALKTHROUGH.md và docs/FRONTEND_ARCHITECTURE.md.

## Giới hạn và việc cần làm trước khi gọi là production

- Chưa có phân quyền/auth, mã hóa truyền dữ liệu TLS, antivirus upload và quota.
- Backend vẫn chạy job ThreadPool trong một process; restart thì job running bị đánh failed.
- Chưa có API inference trên dataset mới bằng pretrained model đã lưu.
- Frontend cần chạy `npm install` và `npm run build` trên máy có internet để xác thực bundle cuối cùng.
