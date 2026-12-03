# Nâng cấp từ Configurable ML Studio v1 lên v2 Dashboard + Wizard

**Không giải nén đè trực tiếp lên thư mục đang chạy nếu đã upload dữ liệu hoặc có thí nghiệm cũ.** Nên giữ nguyên v1 làm bản sao lưu.

## Cách an toàn nhất

1. Đổi tên thư mục dự án cũ thành `configurable-ml-studio-v1-backup` (đóng VS Code/terminal đang chạy trước).
2. Giải nén ZIP mới ra thư mục riêng `configurable-ml-studio`.
3. Nếu muốn giữ dữ liệu/jobs, **tắt backend v1**, copy nguyên thư mục `runtime_data/` từ root v1 sang root v2. Trong đó có `datasets/`, `experiments/`, `studio.sqlite3`.
4. Nếu v1 dùng biến `ML_STUDIO_DATA_DIR`, cần copy đúng thư mục từ biến đó thay vì `runtime_data/` mặc định.
5. Tạo lại `.venv` hoặc sử dụng môi trường v1 nếu phụ thuộc tương thích; chạy `npm install` trong `frontend/` mới.
6. Chạy backend và frontend v2, thử mở một experiment cũ. Bảng cũ vẫn hoạt động vì `name` là field tùy chọn và UI dùng tên dự phòng nếu chưa có.

## Không nên copy

- `frontend/node_modules/` cũ: cài lại bằng `npm install`.
- `.venv/` giữa Windows và Linux, hoặc giữa Python phiên bản khác nhau.
- File `frontend/src/App.tsx` cũ: giao diện v2 đã chuyển sang `src/app/App.tsx`.

## Khôi phục nếu xảy ra lỗi

Dừng server v2, giữ nguyên thư mục backup v1, mở lại bằng VS Code và chạy lệnh cũ. Không xóa bản backup hoặc SQLite trước khi xác thực kết quả.

## Các thay đổi API

- `/api/experiments` nhận thêm field `name` tùy chọn.
- `/api/datasets/{id}` hỗ trợ `DELETE` khi không bị experiment nào tham chiếu.
- Các API đọc dữ liệu và train cũ giữ nguyên URL để tương thích.
