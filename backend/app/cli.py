"""Chạy experiment từ dòng lệnh mà KHÔNG CẦN React hoặc deploy app.

Ví dụ từ thư mục backend:
  python -m app.cli --data ../samples/demo_demand.csv --config ../configs/forecast_baseline.yaml
  python -m app.cli --data ../samples/demo_demand.csv --config ../configs/forecast_lstm.yaml
  python -m app.cli --list-models

Chức năng: import CSV/XLSX vào DatasetStore, nạp YAML cấu hình do người dùng sửa,
chạy Experiment Engine đồng bộ, ghi metrics/predictions vào runtime_data.
Nên bắt đầu ở CLI trước, rồi mới chạy web khi đã hiểu pipeline.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import yaml

from app.config import get_settings
from app.data_store import DatasetStore
from app.job_store import JobStore
from app.models.registry import list_models
from app.pipeline.engine import run_experiment
from app.schemas import ExperimentRequest


def main() -> None:
    parser = argparse.ArgumentParser(description="Configurable ML Studio CLI")
    parser.add_argument("--data", type=Path, help="Đường dẫn CSV/XLSX cần chạy")
    parser.add_argument("--config", type=Path, help="YAML chứa cấu hình model/dataset/task")
    parser.add_argument("--list-models", action="store_true", help="Liệt kê model và tham số")
    args = parser.parse_args()
    if args.list_models:
        for spec in list_models():
            print(f"{spec.key} ({spec.task}): {[p.key for p in spec.params]}")
        return
    if not args.data or not args.config:
        parser.error("Cần cả --data và --config, hoặc --list-models.")
    cfg = yaml.safe_load(args.config.read_text(encoding="utf-8"))
    if not isinstance(cfg, dict):
        parser.error("YAML config phải là map key: value")
    settings = get_settings()
    datasets = DatasetStore(settings)
    jobs = JobStore(settings)
    dataset = datasets.save(args.data.name, args.data.read_bytes())
    cfg["dataset_id"] = dataset["id"]
    parsed = ExperimentRequest.model_validate(cfg)
    job = jobs.create(parsed.model_dump(mode="json"))
    print("Dataset:", dataset["id"], "Job:", job["id"])

    def progress(p: int, msg: str) -> None:
        jobs.update(job["id"], "running", p, msg)
        print(f"[{p:3}%] {msg}", flush=True)

    try:
        result = run_experiment(parsed, datasets, settings.artifact_dir / job["id"], progress)
        jobs.update(job["id"], "completed", 100, "Hoàn tất")
    except Exception as exc:
        jobs.update(job["id"], "failed", 100, "Lỗi", str(exc))
        raise
    print("METRICS:", json.dumps(result["test_metrics"], indent=2))
    print("ARTIFACTS:", (settings.artifact_dir / job["id"]).resolve())


if __name__ == "__main__":
    main()
