"""Integration test FastAPI TestClient: upload -> create job -> completed -> download.

Dùng tmp_path cho SQLite/CSV để test không sửa dữ liệu thật của user.
"""
import io
import time

import pandas as pd
from fastapi.testclient import TestClient

from app.main import app


def test_api_end_to_end(tmp_path, monkeypatch):
    monkeypatch.setenv("ML_STUDIO_DATA_DIR", str(tmp_path / "server"))
    records = pd.DataFrame({"Date": pd.date_range("2025-01-01", periods=100).strftime("%Y-%m-%d"),
                            "Volume": list(range(100)), "Price": [11 + i * .4 for i in range(100)]})
    with TestClient(app) as client:
        assert client.get("/api/health").status_code == 200
        models = client.get("/api/models").json()
        assert any(m["key"] == "ridge" for m in models)
        upload = client.post("/api/datasets", files={"file": ("data.csv", io.BytesIO(records.to_csv(index=False).encode()), "text/csv")})
        assert upload.status_code == 201, upload.text
        dataset_id = upload.json()["id"]
        config = {"dataset_id": dataset_id, "task": "tabular_regression", "target_column": "Price",
                  "feature_columns": ["Volume"], "model_key": "ridge", "model_params": {"alpha": 0.5}}
        start = client.post("/api/experiments", json=config)
        assert start.status_code == 202, start.text
        job_id = start.json()["experiment_id"]
        for _ in range(120):
            job = client.get(f"/api/experiments/{job_id}").json()
            if job["status"] in ("completed", "failed"):
                break
            time.sleep(.05)
        assert job["status"] == "completed", job.get("error")
        assert job["result"]["test_metrics"]["rmse"] >= 0
        assert client.get(f"/api/experiments/{job_id}/download/predictions").status_code == 200
        assert client.get(f"/api/experiments/{job_id}/download/unknown").status_code == 404
