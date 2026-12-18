"""Các baseline time series từ định hướng Rossmann repo: naive, seasonal naive, MA.

Vai trò:
- Baseline không cần fit, dùng giá trị lịch sử THỰC đến thời điểm dự báo.
- Nhận target_index / horizon để bảo đảm không sử dụng future target.
- Là mốc so sánh quan trọng trước khi đánh giá LSTM.

Tùy chỉnh:
- period=7 cho seasonal naive theo tuần; window=7/30 cho moving average.
"""
from __future__ import annotations

import numpy as np

from app.models.registry import register_model
from app.schemas import ModelSpec, ParamSpec


@register_model(ModelSpec(
    key="naive", label="Naive (giá trị cuối)", family="baseline",
    task="time_series_forecasting", description="Dự báo bằng quan sát mới nhất được phép biết.",
    params=[],
))
def naive(values: np.ndarray, target_indices: np.ndarray, horizon: int, params: dict):
    return values[target_indices - horizon].astype(float)


@register_model(ModelSpec(
    key="seasonal_naive", label="Seasonal Naive", family="baseline",
    task="time_series_forecasting", description="Lấy giá trị cùng mùa trước đó (thường 7 ngày). Period phải >= horizon.",
    params=[ParamSpec(key="period", label="Chu kỳ", kind="int", default=7,
        min=1, max=365, step=1, description="Khoảng cách mùa; ví dụ 7 cho mẫu ngày.",
        search_values=[7, 14, 28])],
))
def seasonal_naive(values: np.ndarray, target_indices: np.ndarray, horizon: int, params: dict):
    period = params["period"]
    if period < horizon:
        raise ValueError("seasonal_naive yêu cầu period >= horizon để không nhìn tương lai.")
    indices = target_indices - period
    if np.any(indices < 0):
        raise ValueError("Dữ liệu quá ngắn cho chu kỳ seasonal naive.")
    return values[indices].astype(float)


@register_model(ModelSpec(
    key="moving_average", label="Moving Average", family="baseline",
    task="time_series_forecasting", description="Trung bình các quan sát gần nhất; dùng window=7 hoặc 30.",
    params=[ParamSpec(key="window", label="Window", kind="int", default=7,
        min=2, max=365, step=1, description="Số quan sát gần nhất để tính trung bình.",
        search_values=[7, 14, 30])],
))
def moving_average(values: np.ndarray, target_indices: np.ndarray, horizon: int, params: dict):
    window = params["window"]
    if np.any(target_indices - horizon - window + 1 < 0):
        raise ValueError("Dữ liệu lịch sử chưa đủ cho moving average window đã chọn.")
    return np.array([
        values[index - horizon - window + 1:index - horizon + 1].mean()
        for index in target_indices
    ], dtype=float)
