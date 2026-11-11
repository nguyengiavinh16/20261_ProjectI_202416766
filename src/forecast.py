# src/forecast.py
# Nhiệm vụ: tạo dự báo từ model đã huấn luyện.
#
# Thiết kế:
# - predict() chỉ làm 1 việc: model đã train → dự báo Sales (đơn vị gốc).
# - Hàm tự scale X nếu cần (nếu truyền scaler_X).
# - Hàm tự inverse_transform y nếu cần (nếu truyền scaler_y).
# - Có thêm predict_all() để dự báo nhiều tập cùng lúc.

import numpy as np
import torch


# ============================================================
# HÀM CHÍNH
# ============================================================
def predict(model, X, scaler_X=None, scaler_y=None, device="cpu"):
    """
    Tạo dự báo từ model LSTM đã huấn luyện.

    Tham số
    -------
    model : torch.nn.Module
        Model LSTM đã train (đã có trọng số tốt).
    X : torch.Tensor hoặc np.ndarray
        Dữ liệu đầu vào, shape (N, lookback, n_features).
        Có thể là dữ liệu CHƯA scale hoặc ĐÃ scale — tùy việc có
        truyền `scaler_X` hay không.
    scaler_X : sklearn scaler | None
        - Nếu truyền: X sẽ được transform bằng scaler_X trước khi dự báo.
          → Dùng khi X của bạn còn là giá trị gốc (chưa scale).
        - Nếu None: X được coi là đã scale sẵn.
    scaler_y : sklearn scaler | None
        - Nếu truyền: kết quả dự báo (đã scale) sẽ được inverse_transform
          về đơn vị Sales gốc (VNĐ/doanh số thật).
        - Nếu None: trả về kết quả ở thang đo hiện tại của model.
    device : str | torch.device
        "cpu" hoặc "cuda". Mặc định "cpu".

    Trả về
    ------
    np.ndarray
        Mảng 1 chiều shape (N,) — giá trị Sales dự báo.
        - Nếu có scaler_y: đơn vị Sales gốc.
        - Nếu không: đơn vị scale.
    """
    # 1. Chuyển model sang chế độ evaluation.
    model.eval()
    model = model.to(device)

    # 2. Chuẩn bị X (tensor + scale nếu cần).
    if not torch.is_tensor(X):
        X = torch.tensor(X, dtype=torch.float32)

    X = X.float()

    if scaler_X is not None:
        n_features = X.shape[-1]
        X_flat = X.reshape(-1, n_features).numpy()
        X_scaled = scaler_X.transform(X_flat)
        X = torch.tensor(X_scaled.reshape(X.shape), dtype=torch.float32)

    X = X.to(device)

    # 3. Tắt tính gradient khi dự báo + tạo prediction.
    with torch.no_grad():
        preds_scaled = model(X).cpu().numpy().reshape(-1, 1)

    # 4. Chuyển kết quả về đơn vị doanh số gốc nếu trước đó đã chuẩn hóa target.
    if scaler_y is not None:
        preds = scaler_y.inverse_transform(preds_scaled).ravel()
    else:
        preds = preds_scaled.ravel()

    return preds


# ============================================================
# HÀM HỖ TRỢ
# ============================================================
def predict_all(model, X_val, X_test, scaler_X=None, scaler_y=None, device="cpu"):
    """
    Dự báo đồng thời val + test. Tiện cho bước đánh giá.
    Trả về (y_val_pred, y_test_pred).
    """
    y_val_pred = predict(model, X_val, scaler_X=scaler_X, scaler_y=scaler_y, device=device)
    y_test_pred = predict(model, X_test, scaler_X=scaler_X, scaler_y=scaler_y, device=device)
    return y_val_pred, y_test_pred


def predict_residuals(model, X_val, y_val_true, scaler_X=None, scaler_y=None, device="cpu"):
    """
    Dự báo trên val và tính residuals = y_true - y_pred.
    Dùng cho bước Inventory Optimization.

    Trả về
    ------
    (y_val_pred, residuals) : tuple(np.ndarray, np.ndarray)
    """
    y_val_pred = predict(model, X_val, scaler_X=scaler_X, scaler_y=scaler_y, device=device)

    if torch.is_tensor(y_val_true):
        y_val_true = y_val_true.numpy()
    y_val_true = np.asarray(y_val_true, dtype=float).ravel()

    residuals = y_val_true - y_val_pred
    return y_val_pred, residuals