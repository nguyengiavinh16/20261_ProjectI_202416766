"""Model Registry: nguồn chân lý duy nhất về model và các hyperparameters.

Vai trò:
- Mỗi adapter tự đăng ký qua @register_model(spec).
- GET /api/models đọc trực tiếp spec, frontend tự render input tương ứng.
- Validation model_params dùng cùng spec nên tránh lệch frontend/backend.

Thêm model:
1. Tạo models/my_model.py và dùng @register_model(ModelSpec(...)).
2. Model được auto-discover, không cần sửa file registry/frontend.
3. Engine gọi callable đã đăng ký theo task / family; xem docs/ADD_MODEL.md.
"""
from __future__ import annotations

from collections.abc import Callable
from importlib import import_module
from pathlib import Path
from pkgutil import iter_modules
from typing import Any

from app.schemas import ModelSpec, ParamSpec

_REGISTRY: dict[str, tuple[ModelSpec, Callable[..., Any]]] = {}
_LOADED = False


def register_model(spec: ModelSpec):
    def decorator(fn: Callable[..., Any]):
        if spec.key in _REGISTRY:
            raise RuntimeError(f"Model key đã tồn tại: {spec.key}")
        _REGISTRY[spec.key] = (spec, fn)
        return fn
    return decorator


def load_builtin_models() -> None:
    global _LOADED
    if not _LOADED:
        # Auto-discovery: chỉ cần thêm file .py trong app/models và @register_model.
        for item in iter_modules([str(Path(__file__).parent)]):
            if item.name != "registry" and not item.name.startswith("_"):
                import_module(f"app.models.{item.name}")
        _LOADED = True


def list_models() -> list[ModelSpec]:
    load_builtin_models()
    return [pair[0] for pair in _REGISTRY.values()]


def get_model(key: str) -> tuple[ModelSpec, Callable[..., Any]]:
    load_builtin_models()
    if key not in _REGISTRY:
        raise ValueError(f"Model '{key}' không tồn tại. Hãy gọi GET /api/models.")
    return _REGISTRY[key]


def validate_params(spec: ModelSpec, params: dict[str, Any]) -> dict[str, Any]:
    allowed = {item.key: item for item in spec.params}
    unknown = set(params) - set(allowed)
    if unknown:
        raise ValueError(f"Tham số không được hỗ trợ cho {spec.key}: {sorted(unknown)}")
    merged = {key: item.default for key, item in allowed.items()}
    merged.update(params)
    for key, val in merged.items():
        item: ParamSpec = allowed[key]
        if item.kind == "int" and (isinstance(val, bool) or not isinstance(val, int)):
            raise ValueError(f"{key} phải là số nguyên.")
        if item.kind == "float" and (isinstance(val, bool) or not isinstance(val, (float, int))):
            raise ValueError(f"{key} phải là số thực.")
        if item.kind == "bool" and not isinstance(val, bool):
            raise ValueError(f"{key} phải là boolean.")
        if item.kind == "choice" and val not in (item.choices or []):
            raise ValueError(f"{key} chỉ chấp nhận: {item.choices}")
        if item.kind in ("int", "float"):
            if item.min is not None and val < item.min:
                raise ValueError(f"{key} nhỏ hơn {item.min}.")
            if item.max is not None and val > item.max:
                raise ValueError(f"{key} lớn hơn {item.max}.")
    return merged
