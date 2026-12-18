"""Pipeline tabular regression: split ngẫu nhiên, encode, fit, validate, test.

Vai trò:
- Fit imputer/one-hot encoding CHỈ trên tập train khi chọn tham số.
- Sau khi chọn tham số bằng validation, refit train+validation và đánh giá test.
- Không fit scaler trên toàn bộ dataset trước khi chia (tránh data leakage).

Mở rộng: nếu cần classification hoặc time-based split cho bảng, tạo pipeline khác.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.pipeline.common import numeric_target
from app.pipeline.metrics import regression_metrics
from app.schemas import ExperimentRequest


@dataclass
class TabularData:
    X: pd.DataFrame
    y: np.ndarray
    train_ids: np.ndarray
    val_ids: np.ndarray
    test_ids: np.ndarray
    numeric_cols: list[str]
    categorical_cols: list[str]


def prepare_tabular(df: pd.DataFrame, cfg: ExperimentRequest) -> TabularData:
    if len(df) < 40:
        raise ValueError("Tabular regression cần tối thiểu 40 dòng.")
    X = df[cfg.feature_columns].copy()
    y = numeric_target(df, cfg.target_column)
    indices = np.arange(len(df))
    train_val, test = train_test_split(indices, test_size=cfg.test_size, random_state=cfg.seed)
    relative_val = cfg.validation_size / (1 - cfg.test_size)
    train, val = train_test_split(train_val, test_size=relative_val, random_state=cfg.seed)
    if min(len(train), len(val), len(test)) < 5:
        raise ValueError("Split quá nhỏ; mỗi tập cần tối thiểu 5 dòng.")
    num_cols = X.select_dtypes(include=np.number).columns.tolist()
    cat_cols = [col for col in X.columns if col not in num_cols]
    return TabularData(X, y, np.array(train), np.array(val), np.array(test), num_cols, cat_cols)


def make_pipeline(data: TabularData, estimator: Any) -> Pipeline:
    transformers = []
    if data.numeric_cols:
        transformers.append(("numeric", Pipeline([
            ("imputer", SimpleImputer(strategy="median", keep_empty_features=True)),
            ("scaler", StandardScaler()),
        ]), data.numeric_cols))
    if data.categorical_cols:
        transformers.append(("categorical", Pipeline([
            ("imputer", SimpleImputer(strategy="constant", fill_value="missing", keep_empty_features=True)),
            ("one_hot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
        ]), data.categorical_cols))
    return Pipeline([("preprocess", ColumnTransformer(transformers)), ("model", estimator)])


def train_validate_tabular(data: TabularData, builder, params: dict, seed: int):
    model = make_pipeline(data, builder(params, seed))
    model.fit(data.X.iloc[data.train_ids], data.y[data.train_ids])
    predicted = model.predict(data.X.iloc[data.val_ids])
    return regression_metrics(data.y[data.val_ids], predicted), predicted


def final_fit_tabular(data: TabularData, builder, params: dict, seed: int):
    # Validation đã dùng để chọn model => có thể đưa lại vào train trước test.
    model = make_pipeline(data, builder(params, seed))
    train_val = np.concatenate([data.train_ids, data.val_ids])
    model.fit(data.X.iloc[train_val], data.y[train_val])
    predicted = model.predict(data.X.iloc[data.test_ids])
    return model, predicted, regression_metrics(data.y[data.test_ids], predicted)
