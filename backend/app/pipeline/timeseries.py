"""Time-series pipeline: chronological split, fit preprocess trên train, tạo windows.

Định nghĩa horizon: target tại vị trí t+h-1, input kết thúc tại t-1.
Như vậy mọi giá trị input đều đứng TRƯỚC nhãn được dự báo.
Validation/test windows có thể nhìn lại lịch sử của split trước, không thấy nhãn
trong tương lai; đúng với rolling one-origin-per-step evaluation có cập nhật quan sát.

Thay lookback, horizon, feature columns bằng API config, không hard-code Rossmann.
"""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.pipeline.common import numeric_target
from app.schemas import ExperimentRequest


@dataclass
class SequenceData:
    values: np.ndarray
    dates: list[str]
    target_indices_train: np.ndarray
    target_indices_val: np.ndarray
    target_indices_test: np.ndarray
    x_train: np.ndarray
    x_val: np.ndarray
    x_test: np.ndarray
    y_train_scaled: np.ndarray
    y_val_scaled: np.ndarray
    y_test_scaled: np.ndarray
    target_scaler: StandardScaler
    feature_preprocessor: ColumnTransformer | None
    feature_names: list[str]
    lookback: int
    horizon: int


def prepare_series(df: pd.DataFrame, cfg: ExperimentRequest, *, for_lstm: bool) -> SequenceData:
    n = len(df)
    split_train = int(n * (1 - cfg.test_size - cfg.validation_size))
    split_val = int(n * (1 - cfg.test_size))
    minimum = cfg.lookback + cfg.horizon + 12
    if split_train < minimum or split_val - split_train < 5 or n - split_val < 5:
        raise ValueError(f"Chuỗi quá ngắn. Train cần ít nhất lookback+horizon+12 = {minimum} dòng.")
    values = numeric_target(df, cfg.target_column)
    if not np.all(np.isfinite(values)):
        raise ValueError("Target chứa inf hoặc NaN.")
    dates = df[cfg.time_column].dt.strftime("%Y-%m-%dT%H:%M:%S").tolist()
    target_scaler = StandardScaler().fit(values[:split_train].reshape(-1, 1))
    # Dữ liệu đưa vào LSTM: chỉ dùng đặc trưng tại các bước lịch sử; target history là tùy chọn.
    names = list(cfg.feature_columns)
    if cfg.include_target_history:
        names.append(cfg.target_column)
    if for_lstm and not names:
        raise ValueError("LSTM cần feature_columns hoặc include_target_history=true.")
    if for_lstm and n > 40000:
        raise ValueError("LSTM MVP giới hạn 40.000 dòng để tránh cạn RAM; hãy lấy mẫu/giới hạn dữ liệu.")
    preprocessor = None
    features = np.empty((n, 0), dtype=np.float32)
    if for_lstm:
        X = df[names].copy()
        num_cols = X.select_dtypes(include=np.number).columns.tolist()
        cat_cols = [c for c in names if c not in num_cols]
        transforms = []
        if num_cols:
            transforms.append(("num", Pipeline([
                ("impute", SimpleImputer(strategy="median", keep_empty_features=True)),
                ("scale", StandardScaler()),
            ]), num_cols))
        if cat_cols:
            transforms.append(("cat", Pipeline([
                ("impute", SimpleImputer(strategy="constant", fill_value="missing", keep_empty_features=True)),
                ("encode", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
            ]), cat_cols))
        preprocessor = ColumnTransformer(transforms)
        features = preprocessor.fit_transform(X.iloc[:split_train])
        # Với toàn bộ dữ liệu, vẫn chỉ dùng transform đã fit ở train.
        features = preprocessor.transform(X).astype(np.float32)
    indices = np.arange(cfg.lookback + cfg.horizon - 1, n)
    train_ids = indices[indices < split_train]
    val_ids = indices[(indices >= split_train) & (indices < split_val)]
    test_ids = indices[indices >= split_val]
    if min(map(len, [train_ids, val_ids, test_ids])) < 5:
        raise ValueError("Không đủ windows trong một split; giảm lookback/horizon hoặc tăng dữ liệu.")

    def make_x(ids: np.ndarray) -> np.ndarray:
        if not for_lstm:
            return np.empty((len(ids), cfg.lookback, 0), dtype=np.float32)
        # idx = nhãn; input kết thúc tại idx-horizon (được biết vào lúc dự báo)
        return np.stack([features[idx-cfg.horizon-cfg.lookback+1:idx-cfg.horizon+1] for idx in ids])

    def make_y(ids: np.ndarray) -> np.ndarray:
        return target_scaler.transform(values[ids].reshape(-1, 1)).astype(np.float32).ravel()

    return SequenceData(
        values=values, dates=dates,
        target_indices_train=train_ids, target_indices_val=val_ids, target_indices_test=test_ids,
        x_train=make_x(train_ids), x_val=make_x(val_ids), x_test=make_x(test_ids),
        y_train_scaled=make_y(train_ids), y_val_scaled=make_y(val_ids), y_test_scaled=make_y(test_ids),
        target_scaler=target_scaler, feature_preprocessor=preprocessor,
        feature_names=names, lookback=cfg.lookback, horizon=cfg.horizon,
    )
