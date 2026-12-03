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


def test_dataset_deletion_guard(tmp_path, monkeypatch):
    """An unused dataset can be deleted, but experiments keep their input data."""
    monkeypatch.setenv("ML_STUDIO_DATA_DIR", str(tmp_path / "deletion"))
    records = pd.DataFrame({"Date": list(range(40)), "Sales": list(range(40)), "Quantity": list(range(40))})
    content = records.to_csv(index=False).encode()
    with TestClient(app) as client:
        first = client.post("/api/datasets", files={"file": ("unused.csv", io.BytesIO(content), "text/csv")})
        dataset_id = first.json()["id"]
        assert client.delete(f"/api/datasets/{dataset_id}").status_code == 204
        assert client.get(f"/api/datasets/{dataset_id}").status_code == 404

        second = client.post("/api/datasets", files={"file": ("used.csv", io.BytesIO(content), "text/csv")})
        used = second.json()["id"]
        config = {"name": "Guarded job", "dataset_id": used, "task": "tabular_regression",
                  "target_column": "Sales", "feature_columns": ["Quantity"],
                  "model_key": "ridge", "model_params": {"alpha": 1.0}}
        job = client.post("/api/experiments", json=config)
        assert job.status_code == 202, job.text
        assert client.get(f"/api/experiments/{job.json()['experiment_id']}").json()["config"]["name"] == "Guarded job"
        assert client.delete(f"/api/datasets/{used}").status_code == 409
