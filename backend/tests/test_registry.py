"""Kiểm tra model registry: không nhận tham số lạ và hỗ trợ model động.

Muốn thêm model mới thì bổ sung test model-spec và task tương ứng ở đây.
"""
import pytest

from app.models.registry import get_model, list_models, validate_params


def test_specs_and_defaults():
    names = {m.key for m in list_models()}
    assert {"ridge", "random_forest", "naive", "seasonal_naive", "moving_average", "lstm"} <= names
    spec, _ = get_model("lstm")
    result = validate_params(spec, {"epochs": 4, "hidden_size": 16})
    assert result["epochs"] == 4 and result["num_layers"] == 2


def test_invalid_param_is_rejected():
    spec, _ = get_model("ridge")
    with pytest.raises(ValueError, match="không được hỗ trợ"):
        validate_params(spec, {"unknown": 123})
    with pytest.raises(ValueError, match="nhỏ hơn"):
        validate_params(spec, {"alpha": -2.0})
