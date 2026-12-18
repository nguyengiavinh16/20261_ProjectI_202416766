"""Các chỉ số hồi quy: MAE, RMSE, R² và WAPE (tránh chia cho từng 0).

Vai trò: một bộ metric dùng chung cho Ridge, RF, naive, moving average, LSTM.
Mở rộng tại file này nếu cần RMSPE, sMAPE hoặc metric theo domain.
"""
from __future__ import annotations

import numpy as np
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


def regression_metrics(actual: np.ndarray, predicted: np.ndarray) -> dict[str, float | None]:
    actual = np.asarray(actual, dtype=float)
    predicted = np.asarray(predicted, dtype=float)
    mae = float(mean_absolute_error(actual, predicted))
    rmse = float(np.sqrt(mean_squared_error(actual, predicted)))
    result: dict[str, float | None] = {"mae": mae, "rmse": rmse}
    result["r2"] = float(r2_score(actual, predicted)) if len(actual) >= 2 else None
    denominator = float(np.abs(actual).sum())
    result["wape_percent"] = (float(np.abs(actual-predicted).sum()) / denominator * 100) if denominator > 0 else None
    return result
