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

def predict(model, X, scaler_X=None, scaler_y=None, device="cpu"):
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