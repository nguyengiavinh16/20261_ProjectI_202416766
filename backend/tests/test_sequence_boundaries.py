"""Bài test ranh giới window/horizon: nhãn không được lọt vào cửa sổ input.

Cực quan trọng khi refactor LSTM hoặc thêm lag/rolling features trong tương lai.
"""
from __future__ import annotations

import numpy as np

from app.pipeline.common import filter_and_sort
from app.pipeline.timeseries import prepare_series
from app.schemas import ExperimentRequest


def test_horizon_three_uses_strict_past(store, dataset_id):
    cfg = ExperimentRequest(
        dataset_id=dataset_id,
        task="time_series_forecasting", target_column="Sales", feature_columns=[],
        include_target_history=True, time_column="Date", model_key="lstm",
        lookback=7, horizon=3,
    )
    frame = filter_and_sort(store.load(dataset_id), cfg)
    prepared = prepare_series(frame, cfg, for_lstm=True)
    assert prepared.x_train.shape[1] == 7
    assert prepared.x_train.shape[2] == 1
    # Với sample đầu, target_idx = lookback+horizon-1 = 9.
    # Input cần dùng y[0..6], KHÔNG dùng y[7..9].
    idx = int(prepared.target_indices_train[0])
    assert idx == 9
    train_mean = frame["Sales"].to_numpy()[:int(len(frame) * .7)].mean()
    assert np.isclose(prepared.target_scaler.mean_[0], train_mean)
    # So sánh với giá trị scale từ train-only preprocessor.
    expected = prepared.feature_preprocessor.transform(frame[["Sales"]].iloc[0:7]).astype(np.float32)
    assert np.allclose(prepared.x_train[0], expected)
    assert idx - cfg.horizon < idx
    assert prepared.target_indices_train.max() < prepared.target_indices_val.min()
    assert prepared.target_indices_val.max() < prepared.target_indices_test.min()
