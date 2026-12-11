"""Dataset Store: nhận file CSV/XLSX, xem trước và đọc lại theo ID ngẫu nhiên.

Vai trò:
- Không phụ thuộc Rossmann hay đường dẫn cố định trong repo cũ.
- Giới hạn kích thước, kiểm tra filename/extension, lưu vào thư mục riêng UUID.
- Chỉ cho phép load file được server tạo; không cho client tự truyền path.
- Trả metadata cột, null, số dòng và nhóm giá trị để frontend gợi ý cấu hình.

Lưu ý: prototype nội bộ, không antivirus/multi-user ACL. Không deploy public.
"""
from __future__ import annotations

import io
import json
import re
import shutil
import uuid
from datetime import date, datetime
from pathlib import Path
from typing import Any, BinaryIO

import numpy as np
import pandas as pd

from app.config import Settings

ALLOWED_EXTENSIONS = {".csv", ".xlsx"}
CHUNK_SIZE = 1024 * 1024


def json_safe(value: Any) -> Any:
    if value is None or (not isinstance(value, (list, dict)) and bool(pd.isna(value))):
        return None
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.floating,)):
        return float(value) if np.isfinite(value) else None
    if isinstance(value, (datetime, date, pd.Timestamp)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): json_safe(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_safe(x) for x in value]
    return value


class DatasetStore:
    def __init__(self, settings: Settings):
        self.settings = settings
        settings.initialize()

    def save(self, filename: str, payload: bytes) -> dict:
        return self.save_stream(filename, io.BytesIO(payload))

    def save_stream(self, filename: str, stream: BinaryIO) -> dict:
        safe_name = Path(filename).name
        ext = Path(safe_name).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise ValueError("Chỉ chấp nhận .csv hoặc .xlsx.")
        limit_mb = self.settings.max_upload_mb_for(safe_name)
        max_bytes = limit_mb * 1024 * 1024
        dataset_id = uuid.uuid4().hex
        folder = self.settings.upload_dir / dataset_id
        folder.mkdir(parents=True, exist_ok=False)
        filepath = folder / f"source{ext}"
        try:
            total = 0
            with filepath.open("wb") as out:
                while True:
                    chunk = stream.read(CHUNK_SIZE)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > max_bytes:
                        raise ValueError(f"File {ext} vượt quá {limit_mb} MB.")
                    out.write(chunk)
            if total == 0:
                raise ValueError("File trống.")
            df = self._read(filepath)
            if not 10 <= len(df) <= 500000:
                raise ValueError("Dataset cần 10–500.000 dòng cho phiên bản hiện tại.")
            if df.columns.duplicated().any():
                raise ValueError("Dataset chứa tên cột lặp.")
            if any(not isinstance(c, str) or not c.strip() for c in df.columns):
                raise ValueError("Có tên cột rỗng hoặc không hợp lệ.")
            meta = self._metadata(dataset_id, safe_name, df)
            (folder / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
        except Exception:
            shutil.rmtree(folder, ignore_errors=True)
            raise
        return meta

    def _read(self, filepath: Path) -> pd.DataFrame:
        if filepath.suffix.lower() == ".csv":
            try:
                df = pd.read_csv(filepath, low_memory=False)
            except UnicodeDecodeError:
                df = pd.read_csv(filepath, encoding="utf-8-sig", low_memory=False)
        else:
            df = pd.read_excel(filepath)
        df.columns = [str(col).strip() for col in df.columns]
        return df

    def _metadata(self, dataset_id: str, name: str, df: pd.DataFrame) -> dict:
        columns = []
        for col in df.columns:
            series = df[col]
            examples = series.dropna().astype(str).unique()[:8].tolist()
            unique_values = (
                series.dropna().astype(str).value_counts().head(30).index.tolist()
                if series.nunique(dropna=True) <= 30 else []
            )
            columns.append({
                "name": col,
                "dtype": str(series.dtype),
                "missing": int(series.isna().sum()),
                "examples": examples,
                "options": unique_values,
            })
        return {
            "id": dataset_id,
            "name": name,
            "rows": int(len(df)),
            "columns": columns,
            "preview": json_safe(df.head(12).to_dict(orient="records")),
        }

    def get(self, dataset_id: str) -> dict:
        if not re.fullmatch(r"[0-9a-f]{32}", dataset_id):
            raise FileNotFoundError("ID dataset không hợp lệ.")
        location = self.settings.upload_dir / dataset_id / "meta.json"
        if not location.is_file():
            raise FileNotFoundError("Không tìm thấy dataset.")
        return json.loads(location.read_text(encoding="utf-8"))

    def load(self, dataset_id: str) -> pd.DataFrame:
        self.get(dataset_id)
        folder = self.settings.upload_dir / dataset_id
        candidates = [x for x in folder.iterdir() if x.name in ("source.csv", "source.xlsx")]
        if len(candidates) != 1:
            raise FileNotFoundError("Dataset nguồn đã bị xóa.")
        return self._read(candidates[0])

    def list_all(self) -> list[dict]:
        found = []
        for path in sorted(self.settings.upload_dir.glob("*/meta.json"), reverse=True):
            try:
                found.append(json.loads(path.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                continue
        return found

    def delete(self, dataset_id: str) -> None:
        """Remove an uploaded dataset by verified ID (only if API dependency guard allows it)."""
        self.get(dataset_id)  # Validate UUID and existence before touching files.
        folder = self.settings.upload_dir / dataset_id
        if not folder.is_dir():
            raise FileNotFoundError("Không tìm thấy dataset.")
        shutil.rmtree(folder)
