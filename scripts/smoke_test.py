"""Smoke test end-to-end qua HTTP API sau khi đã chạy backend.

Cách chạy: python scripts/generate_demo_data.py (lần đầu)
           python scripts/smoke_test.py
Kiểm tra: health, upload demo, chạy baseline, inventory optimization, tải CSV.
Yêu cầu pip install httpx hoặc backend/requirements-dev.txt.
Để test LSTM, thay config.model_key thành 'lstm' và thêm epochs nhỏ.
"""
from __future__ import annotations

import sys
import time
from pathlib import Path

import httpx

API = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000/api"
ROOT = Path(__file__).resolve().parents[1]


def main() -> None:
    with httpx.Client(timeout=30) as client:
        health = client.get(f"{API}/health")
        health.raise_for_status()
        print("health:", health.json())
        demo = ROOT / "samples" / "demo_demand.csv"
        if not demo.is_file():
            raise SystemExit("Chạy python scripts/generate_demo_data.py trước.")
        with demo.open("rb") as fh:
            response = client.post(f"{API}/datasets", files={"file": (demo.name, fh, "text/csv")})
        response.raise_for_status()
        dataset_id = response.json()["id"]
        print("dataset:", dataset_id)
        config = {
            "dataset_id": dataset_id,
            "task": "time_series_forecasting",
            "target_column": "UnitsSold",
            "feature_columns": ["DayOfWeek", "Promo", "StateHoliday", "Open"],
            "time_column": "Date", "group_column": "Store", "group_value": "1",
            "model_key": "moving_average", "model_params": {"window": 7},
            "lookback": 30, "horizon": 1,
            "hyperparameter_search": {"enabled": False},
            "inventory": {"enabled": True, "demand_unit": "units", "holding_cost": 1,
                          "stockout_cost": 5, "order_step": 10, "scenario_count": 50},
        }
        response = client.post(f"{API}/experiments", json=config)
        response.raise_for_status()
        experiment_id = response.json()["experiment_id"]
        print("job:", experiment_id)
        for _ in range(60):
            job = client.get(f"{API}/experiments/{experiment_id}")
            job.raise_for_status()
            value = job.json()
            print(value["status"], value["progress"], value["message"])
            if value["status"] == "failed":
                raise RuntimeError(value["error"])
            if value["status"] == "completed":
                print("TEST METRICS:", value["result"]["test_metrics"])
                print("INVENTORY:", value["result"]["inventory"]["realized_total_cost"])
                output = ROOT / "samples" / "smoke_predictions.csv"
                with output.open("wb") as f:
                    f.write(client.get(f"{API}/experiments/{experiment_id}/download/predictions").content)
                print("CSV:", output)
                return
            time.sleep(.5)
        raise TimeoutError("Job chưa hoàn thành; xem backend logs.")


if __name__ == "__main__":
    main()
