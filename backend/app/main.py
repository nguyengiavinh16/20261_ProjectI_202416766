"""Điểm khởi động FastAPI và dependency container.

Chức năng:
- Khởi tạo config, SQLite store và worker đúng một lần trong lifespan.
- Đăng ký CORS chỉ cho local React dev (production Nginx gọi same-origin).
- Gắn API routes tại /api; tự sinh OpenAPI docs ở /docs.

Khởi chạy: cd backend && uvicorn app.main:app --reload --port 8000
Không dùng --workers > 1 với in-process worker/SQLite trong MVP.
"""
from __future__ import annotations

from contextlib import asynccontextmanager
from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import get_settings
from app.data_store import DatasetStore
from app.job_store import JobStore
from app.worker import ExperimentWorker


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    datasets = DatasetStore(settings)
    jobs = JobStore(settings)
    worker = ExperimentWorker(settings, datasets, jobs)
    app.state.services = SimpleNamespace(settings=settings, datasets=datasets, jobs=jobs, worker=worker)
    yield
    worker.shutdown()


app = FastAPI(title="Configurable ML Studio API", version="1.0", lifespan=lifespan)
# Local dev only; chỉnh nguồn CORS qua biến môi trường nếu cần.
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["Content-Type"],
)
app.include_router(router)
