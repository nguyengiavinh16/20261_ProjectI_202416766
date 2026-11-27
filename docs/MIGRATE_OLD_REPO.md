<!-- Hướng dẫn di chuyển repo Rossmann Store Sales / LSTM / Inventory cũ vào cấu trúc mới.
     Không giả định đã sao chép/kiểm tra trực tiếp mã nguồn ban đầu trong phiên này. -->
# Hướng dẫn tái sử dụng code Rossmann cũ

Phần repo cũ đã mô tả bài toán dự báo **Sales** theo ngày, tập Store 1, input từ các đặc trưng như `DayOfWeek`, `Promo`, `StateHoliday`, `SchoolHoliday`, `Open`, LSTM 30 ngày, loss MSE, Adam, early stopping; sau đó sử dụng residual sampling/grid search cho quyết định inventory. Nguồn gốc các module cũ thường gồm `src/data.py`, `src/features.py`, `src/models.py`, `src/train.py`, `src/forecast.py`, `src/inventory.py`, `src/evaluation.py`. **Dưới đây là bản mã nguồn độc lập theo kiến trúc mới, chưa hề tự động sao chép/đối chiếu mọi hàm nguồn cũ.**

| Logic từ repo cũ | Nơi đưa vào mã nguồn mới | Lý do |
|---|---|---|
| Đọc CSV, lọc Store 1 | `data_store.py` + `pipeline/common.py` | Chọn group qua UI, không hard-code Store 1 |
| Date sorting & split thời gian | `pipeline/timeseries.py` | Tránh shuffle dẫn đến future leakage |
| One-hot holiday, scaling | `pipeline/timeseries.py` | Fit chỉ trên train |
| Lag, rolling mean/std | Tạo module `pipeline/feature_engineering.py` nếu cần | Chỉ dùng `shift(1)` trở về trước, không dùng future |
| LSTM architecture, optimizer, early stop | `models/lstm.py` | Model và params tách khỏi API |
| Naive / Seasonal Naive / MA7, MA30 | `models/baselines.py` | Benchmark độc lập LSTM |
| Train/evaluation | `pipeline/engine.py`, `metrics.py` | Một quy trình cho mọi dataset |
| Residual bootstrap + grid search Q | `pipeline/inventory.py` | Bật/tắt độc lập, không tối ưu model |
| Experiment report/figures | `ResultPanel.tsx` và artifacts | Lưu metrics/CSV JSON, hiển thị charts |

## Điểm cần đối chiếu đặc biệt trước khi tuyên bố cùng kết quả

- `Sales` trong Rossmann là **doanh thu** (tiền), **không phải units**; tối ưu tồn kho cần target lượng hàng thực hoặc một phép đổi từ tiền ra units có giá bán bình quân, giá bán thay đổi theo thời gian thì không được dùng unit_price cố định thiếu căn cứ.
- Một phần LSTM gốc có thể chỉ dùng 5 đặc trưng ngoại sinh, không đưa lịch sử `Sales` vào X; để giống thiết kế này, đặt `include_target_history: false` trong `configs/rossmann_store1.example.yaml`.
- Dữ liệu có ngày đóng cửa (`Open=0`) và target 0: phải kiểm tra có cần biến đổi target hoặc lọc ngày đóng cửa theo tiêu chí báo cáo cũ.
- `Customers` là biến có nguy cơ leakage nếu chưa biết tại thời điểm dự báo; mặc định **không** đưa vào features.
- Baseline seasonal naive với `horizon` phải đủ để không nhìn nhãn tương lai; `period >= horizon`.
- Nếu thêm features với lag/rolling, luôn `shift(1)` hoặc chỉ sử dụng lịch sử tính đến thời điểm dự báo; chia trước rồi fit scaler train-only. Nếu rolling cần chấp nhận train history ở đầu validation/test.
- LSTM trong bộ mới có thể dùng categorical one-hot (`StateHoliday`) thay cho cách mã hóa cũ; muốn so sánh MAE/RMSE/WAPE sát 100% phải đồng bộ cùng input columns, scaling, seed, split boundaries, preprocessing và cách xử lý date.
- Split cũ 70/15/15 tương ứng `validation_size: 0.15` và `test_size: 0.15` tại bản mới. Với 942 điểm, số windows/biên có thể khác một vài điểm nếu pipeline cũ cắt trước khi tạo windows.

## Trình tự tích hợp từng bước, tránh hỏng mã gốc

1. Giữ repo cũ nguyên trạng; tạo nhánh/copy riêng cho dự án mới.
2. Chạy `configs/rossmann_store1.example.yaml` trên dữ liệu CSV gốc có đầy đủ cột; thay dữ liệu Store 1 ở UI qua filter.
3. So sánh baseline naive/MA7, kiểm tra ngày nhãn và WAPE, rồi mới so sánh LSTM.
4. Copy và refactor kiến trúc mạng từ `src/models.py` sang `models/lstm.py`; không đưa đọc CSV hay EDA vào module model.
5. Di chuyển feature engineering có kiểm thử leakage (train-only preprocessing, lag chỉ ở quá khứ).
6. Chỉ sau khi dự báo khớp logic cũ mới di chuyển inventory: so sánh objective function/cost model, residual bootstrap, order step và các giả định units.
7. Bổ sung test snapshot trên vài ngày cụ thể; lưu config/version và tái chạy trước khi hoàn thiện UI.
