"""Các route REST cho React: metadata model, dataset, experiment và artifact.

Đây chỉ là lớp HTTP mỏng. Không viết code train trong route:
- Pydantic check JSON shape; get_model check model name và param schema.
- DatasetStore quản file; JobStore quản trạng thái; Worker chạy model.
- UI gọi các endpoint với /api prefix, mô tả ở /docs khi FastAPI chạy.

Bổ sung endpoint mới tại đây; giữ business logic trong services/pipeline.
"""
from __future__ import annotations

from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse

from app.models.registry import get_model, list_models, validate_params
from app.schemas import ExperimentRequest

router = APIRouter(prefix="/api")


def services(request: Request):
    return request.app.state.services


@router.get("/health")
def health():
    return {"status": "ok", "service": "configurable-ml-studio", "api_version": "1.0"}


@router.get("/models")
def models():
    return [spec.model_dump() for spec in list_models()]


@router.post("/datasets", status_code=201)
async def upload_dataset(request: Request, file: UploadFile = File(...)):
    sv = services(request)
    try:
        # Không đọc vô hạn từ untrusted upload.
        content = await file.read(sv.settings.max_upload_mb * 1024 * 1024 + 1)
        return sv.datasets.save(file.filename or "unnamed", content)
    except (ValueError, OSError, UnicodeError) as exc:
        raise HTTPException(400, str(exc)) from exc
    finally:
        await file.close()


@router.get("/datasets")
def dataset_list(request: Request):
    return services(request).datasets.list_all()


@router.get("/datasets/{dataset_id}")
def dataset_detail(dataset_id: str, request: Request):
    try:
        return services(request).datasets.get(dataset_id)
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.delete("/datasets/{dataset_id}", status_code=204)
def delete_dataset(dataset_id: str, request: Request):
    """Delete unused uploaded data; preserve inputs needed for reproducibility."""
    sv = services(request)
    try:
        sv.datasets.get(dataset_id)
        if sv.jobs.uses_dataset(dataset_id):
            raise HTTPException(409, "Dataset đang được thí nghiệm sử dụng nên không thể xóa.")
        sv.datasets.delete(dataset_id)
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.post("/experiments", status_code=202)
def create_experiment(cfg: ExperimentRequest, request: Request):
    sv = services(request)
    try:
        sv.datasets.get(cfg.dataset_id)
        spec, _ = get_model(cfg.model_key)
        if spec.task != cfg.task:
            raise ValueError("Model và task không tương thích.")
        validate_params(spec, cfg.model_params)
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    job = sv.jobs.create(cfg.model_dump(mode="json"))
    sv.worker.submit(job["id"], cfg)
    return {"experiment_id": job["id"], "status": "queued"}


@router.get("/experiments")
def experiment_list(request: Request):
    return services(request).jobs.list_all()


@router.get("/experiments/{experiment_id}")
def experiment_detail(experiment_id: str, request: Request):
    try:
        return services(request).jobs.get(experiment_id)
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc


@router.get("/experiments/{experiment_id}/download/{kind}")
def download_artifact(experiment_id: str, kind: str, request: Request):
    try:
        path = services(request).jobs.artifact(experiment_id, kind)
        return FileResponse(path, filename=path.name, media_type="application/octet-stream")
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc)) from exc
