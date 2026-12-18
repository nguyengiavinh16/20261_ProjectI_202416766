<!-- Tài liệu kỹ thuật thêm model/siêu tham số mới theo Model Registry.
     Chỉ thay file plugin cho model mới; frontend tự sinh form từ JSON metadata. -->
# Hướng dẫn thêm model, sửa kiến trúc hoặc đổi hyperparameters

## A. Nguyên tắc thiết kế

**Source of truth cho mỗi model là file plugin trong `backend/app/models/`.** Model Spec định nghĩa `key`, `label`, `task`, `family` và từng `ParamSpec`: `kind`, `default`, `min/max`, `choices`, `search_values`. Mọi API validate config từ đây; React chỉ duyệt metadata để render input. Vì vậy **không hard-code tham số của từng model trong React**.

Luồng `ModelSpec` → `GET /api/models` → `frontend/src/types.ts (ModelSpec)` → `ExperimentForm (DynamicParam)` → `POST /api/experiments` → `validate_params` → adapter → metrics.

## B. Thêm một scikit-learn model mới

Copy file `backend/app/models/extra_trees.py`, đổi tên thành `my_regressor.py`. Tham khảo adapter tối thiểu sau:

```python
"""Ví dụ plugin cho model mới; file phải có docstring giải thích input/output.

Tạo file app/models/my_regressor.py; registry tự import để tự đăng ký.
"""
from sklearn.ensemble import HistGradientBoostingRegressor
from app.models.registry import register_model
from app.schemas import ModelSpec, ParamSpec

@register_model(ModelSpec(
    key="hist_gradient_boosting", label="Histogram Gradient Boosting",
    task="tabular_regression", family="scikit-learn",
    description="Boosting phi tuyến với histogram bins.",
    params=[
        ParamSpec(key="max_iter", label="Số vòng", kind="int", default=100,
            min=20, max=500, step=10, description="Số vòng boosting.",
            search_values=[50, 100, 200]),
        ParamSpec(key="learning_rate", label="Learning rate", kind="float", default=0.1,
            min=0.001, max=0.5, step=0.01, description="Bước update.",
            search_values=[0.03, 0.1, 0.2]),
    ],
))
def build_model(params: dict, seed: int):
    return HistGradientBoostingRegressor(**params, random_state=seed)
```

Không cần thêm import trong `registry.py`: `load_builtin_models()` tự quét module `.py` ở thư mục `app/models`. Chạy `python -m app.cli --list-models` để kiểm tra. Tabular engine tự dùng sklearn-compatible `fit`/`predict` và lưu `model.joblib`.

## C. Sửa kiến trúc LSTM

Tại `backend/app/models/lstm.py`:

1. Sửa `ForecastNet`: thay `self.rnn` bằng mạng mới. Nếu nhiều output, nhớ vẫn trả đúng shape `[batch]` vì hiện target chỉ có một giá trị.
2. Khi thêm tham số như `bidirectional`, thêm một `ParamSpec(key='bidirectional', kind='bool', default=False, ...)` và đọc `params['bidirectional']` trong `ForecastNet`.
3. Mạng trả về thông qua `LSTMOutput(val_pred, test_pred, history, state_dict, architecture)`. Đảm bảo `val_pred` và `test_pred` là numpy arrays trên **đơn vị gốc** (đã inverse scaling).
4. Chạy `pytest tests/test_engine.py -q`. Nếu đổi định dạng artifact, cập nhật `job_store.py` + `ResultPanel.tsx`.

**Lưu ý**: thay đổi input features/target scaling thì chỉnh `pipeline/timeseries.py`. Thay đổi mạng, optimizer, loss, early stopping thì chỉnh `models/lstm.py`. Không đưa chúng vào `api/routes.py`.

## D. Thêm mô hình dự báo thời gian

Các model `family="baseline"` đang nhận `(values: np.ndarray, target_indices: np.ndarray, horizon: int, params: dict)` và trả `np.ndarray` dự báo theo thứ tự `target_indices`. Tham khảo `models/baselines.py`. Muốn thêm ARIMA/Prophet/phương pháp mới cần training trên train riêng: tạo family/runner contract mới và thêm nhánh dispatch nhỏ trong `pipeline/engine.py`, không sao chép API/React.

Một model khác sử dụng chuẩn `family="pytorch"` có thể giữ hợp đồng `runner(data: SequenceData, params: dict, seed: int) -> LSTMOutput`; đây là nơi phù hợp để thêm GRU, RNN, Transformer encoder. Không phải chỉnh React nếu chỉ thêm plugin và params.

## E. Config là nơi thay đổi nhanh trước khi code

Các file YAML trong `configs/` là **các preset có comment**. Ví dụ trong `forecast_lstm.yaml`:

```yaml
# Test cấu hình mới mà không đổi code mạng:
model_key: lstm
model_params:
  hidden_size: 64
  num_layers: 3
  dropout: 0.2
  epochs: 25
  batch_size: 32
  learning_rate: 0.001
  patience: 8
  gradient_clip: 1.0
```

Có thể bỏ bớt keys, backend sẽ điền `default` từ `ModelSpec`. Nếu nhập key lạ hoặc sai type/range, API và engine báo lỗi có chủ đích.

## F. Tối ưu hóa có hai ý nghĩa khác nhau

**Hyperparameter search** (`pipeline/search.py`) chọn `model_params` bằng validation MAE. `search_values` khai báo từng parameter trong plugin model, hoặc về sau thay RandomSearch bằng Optuna (cần update schema/method).

**Inventory optimization** (`pipeline/inventory.py`) diễn ra sau model forecasting; quyết định quantity Q trên mỗi ngày dựa vào validation residuals + test prediction. Chỉnh `order_cost()` nếu muốn thêm lead time, fixed ordering cost, safety stock, service level. Khi thêm field cost mới, sửa `InventoryOptions` + `frontend/src/types.ts` + form `ExperimentForm.tsx`.

## G. 6 kiểm tra bắt buộc sau khi sửa

1. `python -m app.cli --list-models` chứa model/param mới.
2. `GET /api/models` trả đúng metadata cho UI.
3. Param sai/không hợp lệ bị API 422 từ chối.
4. Trên 2 dataset khác nhau, model vẫn train được không dùng cột Sales cố định.
5. Test target cuối không tham gia fit/preprocess/parameter selection.
6. `python -m pytest tests -q` và `npm run build` đều đạt.
