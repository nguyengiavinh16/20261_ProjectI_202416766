"""Experiment Engine: một entrypoint duy nhất cho toàn bộ backend ML.

Chức năng:
1. Load dataset theo dataset_id, lọc nhóm, sort date, validate cột.
2. Chọn task (tabular/forecast) và model trong registry.
3. Tùy chọn hyperparameter search trên validation CHỨ KHÔNG PHẢI test.
4. Forecast; tùy chọn inventory optimization từ forecast + val residuals.
5. Lưu config, metrics, predictions.csv và model artifact theo experiment ID.

Muốn đổi model: xem models/registry.py và docs/ADD_MODEL.md, không sửa API.
Muốn đổi pipeline/split/metrics: chỉnh pipeline/*.py, không sửa frontend.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Callable

import joblib
import numpy as np
import pandas as pd

from app.data_store import DatasetStore, json_safe
from app.models.registry import get_model, validate_params
from app.pipeline.common import check_columns, filter_and_sort
from app.pipeline.inventory import optimize_inventory
from app.pipeline.metrics import regression_metrics
from app.pipeline.search import choose_params
from app.pipeline.tabular import final_fit_tabular, prepare_tabular, train_validate_tabular
from app.pipeline.timeseries import prepare_series
from app.schemas import ExperimentRequest

Progress = Callable[[int, str], None]


def run_experiment(
    cfg: ExperimentRequest, data_store: DatasetStore, artifact_dir: Path,
    progress: Progress = lambda percent, message: None,
) -> dict:
    artifact_dir.mkdir(parents=True, exist_ok=True)
    (artifact_dir / "config.json").write_text(cfg.model_dump_json(indent=2), encoding="utf-8")
    progress(5, "Đọc dataset và kiểm tra schema")
    df = data_store.load(cfg.dataset_id)
    spec, runner = get_model(cfg.model_key)
    if spec.task != cfg.task:
        raise ValueError(f"Model '{cfg.model_key}' không hỗ trợ task '{cfg.task}'.")
    validate_params(spec, cfg.model_params)
    check_columns(df, cfg)
    df = filter_and_sort(df, cfg)
    progress(10, "Chia train/validation/test, fit preprocessing train-only")

    trial_history = []
    training_history = []
    additional_artifacts = []
    if cfg.task == "tabular_regression":
        data = prepare_tabular(df, cfg)

        def objective(params: dict) -> dict:
            metrics, _ = train_validate_tabular(data, runner, params, cfg.seed)
            return metrics

        chosen, trial_history = choose_params(spec, cfg.model_params, cfg.hyperparameter_search,
                                              objective, cfg.seed, progress)
        progress(73, "Refit model trên train+validation, đánh giá holdout test")
        fitted_model, test_pred, test_metrics = final_fit_tabular(data, runner, chosen, cfg.seed)
        joblib.dump(fitted_model, artifact_dir / "model.joblib")
        additional_artifacts.append("model")
        # residuals chưa dùng bởi inventory trong task tabular; val metrics có sẵn từ search.
        validation_metrics = next(x["metrics"] for x in trial_history if x["params"] == chosen)
        prediction_rows = pd.DataFrame({
            "row_index": data.test_ids.astype(int),
            "actual": data.y[data.test_ids],
            "predicted": test_pred,
        }).sort_values("row_index").reset_index(drop=True)
        inventory_report = None
        split_sizes = {"train": len(data.train_ids), "validation": len(data.val_ids), "test": len(data.test_ids)}

    else:
        is_lstm = spec.family == "pytorch"
        data = prepare_series(df, cfg, for_lstm=is_lstm)
        val_ids, test_ids = data.target_indices_val, data.target_indices_test
        val_actual, test_actual = data.values[val_ids], data.values[test_ids]
        cache = {}

        def run_variant(params: dict):
            key = repr(sorted(params.items()))
            if key not in cache:
                if is_lstm:
                    cache[key] = runner(data, params, cfg.seed)
                else:
                    cache[key] = (
                        runner(data.values, val_ids, cfg.horizon, params),
                        runner(data.values, test_ids, cfg.horizon, params),
                    )
            return cache[key]

        def objective(params: dict) -> dict:
            output = run_variant(params)
            prediction = output.val_pred if is_lstm else output[0]
            return regression_metrics(val_actual, prediction)

        chosen, trial_history = choose_params(spec, cfg.model_params, cfg.hyperparameter_search,
                                              objective, cfg.seed, progress)
        progress(76, "Dự báo và đánh giá test theo thời gian")
        output = run_variant(chosen)
        val_pred = output.val_pred if is_lstm else output[0]
        test_pred = output.test_pred if is_lstm else output[1]
        validation_metrics = regression_metrics(val_actual, val_pred)
        test_metrics = regression_metrics(test_actual, test_pred)
        if is_lstm:
            import torch
            training_history = output.history
            torch.save({"state_dict": output.state_dict, "architecture": output.architecture,
                        "features": data.feature_names, "lookback": cfg.lookback, "horizon": cfg.horizon},
                       artifact_dir / "model.pt")
            joblib.dump({"feature_preprocessor": data.feature_preprocessor,
                         "target_scaler": data.target_scaler}, artifact_dir / "preprocessing.joblib")
            additional_artifacts.extend(["lstm_model", "preprocessing"])
        prediction_rows = pd.DataFrame({
            "date": [data.dates[i] for i in test_ids],
            "actual": test_actual,
            "predicted": test_pred,
        })
        inventory_report = None
        if cfg.inventory.enabled:
            progress(88, "Tối ưu số lượng đặt hàng: bootstrap residual + grid search")
            inventory_report = optimize_inventory(val_actual, val_pred, test_actual, test_pred,
                                                  cfg.inventory, cfg.seed)
            prediction_rows["order_quantity"] = inventory_report["orders"]
        split_sizes = {
            "train": int(len(data.target_indices_train)),
            "validation": int(len(val_ids)), "test": int(len(test_ids)),
        }

    (artifact_dir / "predictions.csv").write_text(prediction_rows.to_csv(index=False), encoding="utf-8")
    progress(96, "Đang ghi metrics, kết quả và artifacts")
    result = {
        "model_key": cfg.model_key,
        "task": cfg.task,
        "chosen_params": chosen,
        "validation_metrics": validation_metrics,
        "test_metrics": test_metrics,
        "split_sizes": split_sizes,
        "hyperparameter_search_enabled": cfg.hyperparameter_search.enabled,
        "search_history": trial_history,
        "training_history": training_history,
        "inventory": inventory_report,
        "prediction_preview": json_safe(prediction_rows.head(150).to_dict(orient="records")),
        "prediction_count": int(len(prediction_rows)),
        "artifacts": ["predictions", "configuration", *additional_artifacts],
        "notes": [
            "Các hyperparameters được chọn từ validation, test chỉ đánh giá một lần.",
            "Time series: rolling evaluation có lịch sử thực trong quá khứ; không tự động dự báo tương lai chưa có dữ liệu.",
            "LSTM giữ checkpoint tốt nhất trên train/validation, chưa refit train+validation.",
        ],
    }
    (artifact_dir / "result.json").write_text(
        json.dumps(json_safe(result), ensure_ascii=False, indent=2), encoding="utf-8"
    )
    progress(100, "Hoàn tất")
    return result
