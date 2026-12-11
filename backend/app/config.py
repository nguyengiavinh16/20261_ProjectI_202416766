"""Ứng dụng: đọc cấu hình môi trường, tạo thư mục dữ liệu và giới hạn tài nguyên.

Vai trò:
- Tập trung những thiết lập dùng chung (đường dẫn, CORS, kích thước upload, số job).
- Cho phép thay đổi bằng biến môi trường thay vì sửa mã nguồn.
- Chưa hỗ trợ production nhiều worker; nếu deploy thực tế phải thêm queue và auth.

Chỉnh sửa:
- Đặt ML_STUDIO_DATA_DIR, ML_STUDIO_MAX_UPLOAD_MB, ML_STUDIO_MAX_XLSX_UPLOAD_MB, ML_STUDIO_MAX_JOBS trong .env.
- Sửa mặc định tại đây khi muốn thay đổi cho mọi môi trường.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    max_upload_mb: int
    max_workers: int
    allowed_origins: tuple[str, ...]
    max_xlsx_upload_mb: int = 20

    def max_upload_mb_for(self, filename: str) -> int:
        if Path(filename).suffix.lower() == ".xlsx":
            return min(self.max_upload_mb, self.max_xlsx_upload_mb)
        return self.max_upload_mb

    @property
    def upload_dir(self) -> Path:
        return self.data_dir / "datasets"

    @property
    def artifact_dir(self) -> Path:
        return self.data_dir / "experiments"

    @property
    def database_path(self) -> Path:
        return self.data_dir / "studio.sqlite3"

    def initialize(self) -> None:
        for folder in (self.data_dir, self.upload_dir, self.artifact_dir):
            folder.mkdir(parents=True, exist_ok=True)


def get_settings() -> Settings:
    root = Path(__file__).resolve().parents[2]
    default_data = root / "runtime_data"
    return Settings(
        data_dir=Path(os.environ.get("ML_STUDIO_DATA_DIR", default_data)).resolve(),
        max_upload_mb=int(os.environ.get("ML_STUDIO_MAX_UPLOAD_MB", "100")),
        max_xlsx_upload_mb=int(os.environ.get("ML_STUDIO_MAX_XLSX_UPLOAD_MB", "20")),
        max_workers=int(os.environ.get("ML_STUDIO_MAX_JOBS", "1")),
        allowed_origins=tuple(
            item.strip() for item in os.environ.get(
                "ML_STUDIO_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
            ).split(",") if item.strip()
        ),
    )
