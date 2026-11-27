"""Random Search tối ưu HYPERPARAMETERS của mô hình theo validation MAE.

Đây KHÔNG phải tối ưu tồn kho. Hai chức năng bật/tắt độc lập.
- disabled: dùng đúng model_params user chọn, không chạy tìm kiếm.
- enabled: thử cả cấu hình gốc và tối đa trials-1 cấu hình được random từ
  ModelSpec.params[].search_values, chọn val MAE thấp nhất.
- Không bao giờ dùng test labels để lựa chọn model.

Thêm thuật toán Bayesian: thay search_params ở đây, giữ interface trả chosen_params.
"""
from __future__ import annotations

import copy
import random
from collections.abc import Callable
from typing import Any

from app.models.registry import validate_params
from app.schemas import HyperparameterSearch, ModelSpec


def choose_params(
    spec: ModelSpec, original: dict[str, Any], options: HyperparameterSearch,
    evaluate: Callable[[dict[str, Any]], dict], seed: int,
    progress: Callable[[int, str], None],
) -> tuple[dict, list[dict]]:
    current = validate_params(spec, original)
    if not options.enabled:
        progress(35, "Đang kiểm tra cấu hình model (không dùng hyperparameter search)")
        metrics = evaluate(current)
        return current, [{"trial": 1, "params": copy.deepcopy(current), "metrics": metrics}]

    rng = random.Random(seed)
    searchable = [p for p in spec.params if p.search_values]
    if not searchable:
        progress(35, "Model không có search space; dùng cấu hình người dùng")
        return current, [{"trial": 1, "params": current, "metrics": evaluate(current)}]

    seen: set[str] = set()
    history = []
    best, best_score = current, float("inf")
    for index in range(options.trials):
        params = dict(current)
        if index > 0:
            for parameter in searchable:
                params[parameter.key] = rng.choice(parameter.search_values)
        signature = repr(sorted(params.items()))
        if signature in seen:
            continue
        seen.add(signature)
        validate_params(spec, params)
        progress(10 + int(55 * index / max(1, options.trials)),
                 f"Hyperparameter search: thử {index+1}/{options.trials}")
        metrics = evaluate(params)
        history.append({"trial": index + 1, "params": params, "metrics": metrics})
        if float(metrics["mae"]) < best_score:
            best_score, best = float(metrics["mae"]), dict(params)
    return best, history
