"""Kiểm thử lõi ML với dataset giả cho tabular, forecast và LSTM.

Bao gồm regression metrics, optional hyperparameter search, data leakage,
optional inventory và artifact output. Không dùng dataset Rossmann cố định.
"""
from __future__ import annotations

import numpy as np

from app.pipeline.engine import run_experiment
from app.pipeline.common import filter_and_sort
from app.pipeline.timeseries import prepare_series
from app.schemas import ExperimentRequest


def test_tabular_without_hyperopt(store, settings, dataset_id):
    cfg = ExperimentRequest(dataset_id=dataset_id, task="tabular_regression",
        target_column="Sales", feature_columns=["Promo", "Holiday"], model_key="ridge")
    artifact = settings.artifact_dir / "tabular"
    output = run_experiment(cfg, store, artifact)
    assert output["test_metrics"]["mae"] >= 0
    assert output["search_history"][0]["trial"] == 1
    assert (artifact / "model.joblib").is_file()
    assert (artifact / "predictions.csv").is_file()


def test_forecast_with_hyperopt_and_inventory(store, settings, dataset_id):
    cfg = ExperimentRequest(dataset_id=dataset_id, task="time_series_forecasting",
        target_column="Units", feature_columns=["Promo", "Holiday"], time_column="Date",
        group_column="Store", group_value="1", model_key="moving_average",
        model_params={"window": 7}, lookback=14, horizon=1,
        hyperparameter_search={"enabled": True, "trials": 3},
        inventory={"enabled": True, "demand_unit": "units", "order_step": 2, "scenario_count": 10})
    output = run_experiment(cfg, store, settings.artifact_dir / "series")
    assert output["inventory"] is not None
    assert len(output["prediction_preview"]) > 5
    assert output["test_metrics"]["rmse"] >= 0


def test_preprocessor_train_only(store, dataset_id):
    cfg = ExperimentRequest(dataset_id=dataset_id, task="time_series_forecasting",
        target_column="Sales", feature_columns=["Promo", "Holiday"], time_column="Date",
        lookback=12, model_key="lstm")
    clean = filter_and_sort(store.load(dataset_id), cfg)
    original = prepare_series(clean, cfg, for_lstm=True)
    changed = clean.copy()
    changed.loc[int(.7 * len(changed)):, "Sales"] += 100_000
    with_future_change = prepare_series(changed, cfg, for_lstm=True)
    assert np.allclose(original.x_train, with_future_change.x_train)
    assert np.allclose(original.target_scaler.mean_, with_future_change.target_scaler.mean_)
    assert not np.allclose(original.y_test_scaled, with_future_change.y_test_scaled)


def test_lstm_small_run(store, settings, dataset_id):
    cfg = ExperimentRequest(dataset_id=dataset_id, task="time_series_forecasting",
        target_column="Sales", feature_columns=["Promo", "Holiday"], time_column="Date",
        model_key="lstm", model_params={"epochs": 2, "hidden_size": 8, "num_layers": 1,
        "patience": 2, "batch_size": 16}, lookback=10, horizon=1)
    result = run_experiment(cfg, store, settings.artifact_dir / "lstm")
    assert len(result["training_history"]) == 2
    assert (settings.artifact_dir / "lstm" / "model.pt").is_file()
    assert (settings.artifact_dir / "lstm" / "preprocessing.joblib").is_file()
