"""Experiment Worker: chạy công việc dài ngoài request HTTP bằng ThreadPoolExecutor.

Chức năng:
- POST /experiments chỉ tạo job; worker chạy model, callback cập nhật SQLite.
- Lỗi được ghi ở job.error để React hiển thị, không làm sập FastAPI.
- max_workers=1 tránh CPU/GPU overload trong máy cá nhân.

Không dùng cho production nhiều worker/process. Khi mở rộng dùng Celery hoặc RQ
và Redis, giữ nguyên run_experiment() làm tác vụ thuần Python.
"""
from __future__ import annotations

import logging
from concurrent.futures import ThreadPoolExecutor

from app.config import Settings
from app.data_store import DatasetStore
from app.job_store import JobStore
from app.pipeline.engine import run_experiment
from app.schemas import ExperimentRequest

logger = logging.getLogger(__name__)


class ExperimentWorker:
    def __init__(self, settings: Settings, datasets: DatasetStore, jobs: JobStore):
        self.settings = settings
        self.datasets = datasets
        self.jobs = jobs
        self.executor = ThreadPoolExecutor(max_workers=settings.max_workers, thread_name_prefix="ml-job")

    def submit(self, job_id: str, cfg: ExperimentRequest) -> None:
        self.executor.submit(self._run, job_id, cfg)

    def _run(self, job_id: str, cfg: ExperimentRequest) -> None:
        def progress(percent: int, message: str) -> None:
            self.jobs.update(job_id, "running", percent, message)
        try:
            progress(1, "Đã bắt đầu xử lý")
            run_experiment(cfg, self.datasets, self.settings.artifact_dir / job_id, progress)
            self.jobs.update(job_id, "completed", 100, "Thí nghiệm hoàn thành")
        except Exception as exc:
            logger.exception("Experiment %s failed", job_id)
            self.jobs.update(job_id, "failed", 100, "Chạy thất bại", str(exc)[:1500])

    def shutdown(self) -> None:
        self.executor.shutdown(wait=False, cancel_futures=False)
