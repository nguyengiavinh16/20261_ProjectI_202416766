"""Experiment Store: quản lý job và trạng thái bằng SQLite cục bộ.

Vai trò:
- API create trả ID tức thì; frontend poll trạng thái theo ID.
- Lưu config/version/progress/result path để có thể xem lại sau restart.
- Dùng giao dịch SQLite từng lời gọi (an toàn hơn biến dict trong RAM).

Giới hạn: SQLite + ThreadPoolExecutor phù hợp single-machine demo, không phải
queue production. Mở rộng Celery/RQ + Redis nếu chạy nhiều server/nhân sự.
"""
from __future__ import annotations

import json
import sqlite3
import uuid
from datetime import datetime, timezone
from pathlib import Path

from app.config import Settings


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


class JobStore:
    def __init__(self, settings: Settings):
        self.settings = settings
        settings.initialize()
        with self._connection() as con:
            con.execute("""
                CREATE TABLE IF NOT EXISTS experiments(
                    id TEXT PRIMARY KEY,
                    status TEXT NOT NULL,
                    progress INTEGER NOT NULL,
                    message TEXT NOT NULL,
                    config_json TEXT NOT NULL,
                    error TEXT,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
            """)
            # Những job bị ngắt khi server restart không được hiển thị là đang chạy mãi.
            con.execute("""UPDATE experiments SET status='failed',
                message='Server đã restart trong khi chạy',
                error='Worker cục bộ không thể tự khôi phục sau restart',
                updated_at=? WHERE status IN ('queued','running')""", (now(),))

    def _connection(self):
        conn = sqlite3.connect(self.settings.database_path, timeout=30)
        conn.row_factory = sqlite3.Row
        return conn

    def create(self, config: dict) -> dict:
        job_id = uuid.uuid4().hex
        date = now()
        with self._connection() as con:
            con.execute("""INSERT INTO experiments
                (id,status,progress,message,config_json,error,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,?)""",
                (job_id, "queued", 0, "Đang xếp hàng", json.dumps(config, ensure_ascii=False), None, date, date))
        return self.get(job_id)

    def update(self, job_id: str, status: str, progress: int, message: str, error: str | None = None):
        with self._connection() as con:
            con.execute("""UPDATE experiments SET status=?, progress=?, message=?,
                error=?, updated_at=? WHERE id=?""", (status, progress, message, error, now(), job_id))

    def get(self, job_id: str) -> dict:
        if len(job_id) != 32 or any(c not in "0123456789abcdef" for c in job_id):
            raise FileNotFoundError("ID experiment không hợp lệ.")
        with self._connection() as con:
            row = con.execute("SELECT * FROM experiments WHERE id=?", (job_id,)).fetchone()
        if row is None:
            raise FileNotFoundError("Không tìm thấy experiment.")
        result = dict(row)
        result["config"] = json.loads(result.pop("config_json"))
        path = self.settings.artifact_dir / job_id / "result.json"
        if path.is_file() and result["status"] == "completed":
            result["result"] = json.loads(path.read_text(encoding="utf-8"))
        else:
            result["result"] = None
        return result

    def list_all(self, limit: int = 200) -> list[dict]:
        with self._connection() as con:
            rows = con.execute("SELECT id FROM experiments ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
        return [self.get(row["id"]) for row in rows]

    def artifact(self, job_id: str, kind: str) -> Path:
        self.get(job_id)
        allowed = {"predictions": "predictions.csv", "configuration": "config.json", "model": "model.joblib", "lstm_model": "model.pt", "preprocessing": "preprocessing.joblib"}
        if kind not in allowed:
            raise FileNotFoundError("Loại artifact không hợp lệ.")
        path = self.settings.artifact_dir / job_id / allowed[kind]
        if not path.is_file():
            raise FileNotFoundError("Artifact không tồn tại (có thể job chưa hoàn tất).")
        return path

    def uses_dataset(self, dataset_id: str) -> bool:
        """Prevent deletion of datasets linked to historical, queued, or running jobs."""
        with self._connection() as con:
            rows = con.execute("SELECT config_json FROM experiments").fetchall()
        return any(json.loads(row["config_json"]).get("dataset_id") == dataset_id for row in rows)
