"""Hàm kiểm tra dataset và lọc chuỗi theo nhóm, dùng chung cho các task.

Vai trò: báo lỗi dễ hiểu ngay khi cột/nhãn/split không hợp lệ.
Chỉnh sửa tại đây để hỗ trợ group series, missing policy hoặc loại task mới.
"""
from __future__ import annotations

import pandas as pd

from app.schemas import ExperimentRequest


def check_columns(df: pd.DataFrame, config: ExperimentRequest) -> None:
    required = {config.target_column, *config.feature_columns}
    if config.time_column and config.task == "time_series_forecasting":
        required.add(config.time_column)
    if config.group_column:
        required.add(config.group_column)
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Dataset thiếu cột: {', '.join(sorted(missing))}")
    if config.task == "time_series_forecasting" and config.time_column == config.target_column:
        raise ValueError("time_column không thể là target_column.")
    if config.task == "time_series_forecasting" and config.time_column in config.feature_columns:
        raise ValueError("Không chọn time_column vào feature_columns; hệ thống tự sort theo thời gian.")


def filter_and_sort(df: pd.DataFrame, config: ExperimentRequest) -> pd.DataFrame:
    df = df.copy()
    if config.group_column:
        df = df[df[config.group_column].astype(str) == config.group_value].copy()
        if df.empty:
            raise ValueError("Không có dòng nào khớp group_value đã nhập.")
    if config.task == "time_series_forecasting":
        df[config.time_column] = pd.to_datetime(df[config.time_column], errors="coerce")
        if df[config.time_column].isna().any():
            raise ValueError("time_column có giá trị ngày/giờ không hợp lệ.")
        if df[config.time_column].duplicated().any():
            raise ValueError("time_column bị lặp. Hãy lọc 1 group hoặc gom dữ liệu theo ngày trước.")
        df = df.sort_values(config.time_column, kind="stable").reset_index(drop=True)
    return df.reset_index(drop=True)


def numeric_target(df: pd.DataFrame, target: str):
    values = pd.to_numeric(df[target], errors="coerce")
    if values.isna().any():
        raise ValueError(f"Target '{target}' phải là số và không chứa giá trị thiếu.")
    return values.to_numpy(dtype=float)
