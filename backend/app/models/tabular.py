"""Hai model hồi quy dạng bảng: Ridge và RandomForestRegressor.

Vai trò:
- Cung cấp model builders cho tabular_pipeline; không đọc dataset hoặc API.
- Spec chứa tất cả tham số hiển thị trên UI và vùng random search.

Mở rộng:
- Đổi cấu hình mặc định, giới hạn, search_values tại đây.
- Thêm model sklearn bằng cách copy một @register_model khác.
"""
from __future__ import annotations

from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import Ridge

from app.models.registry import register_model
from app.schemas import ModelSpec, ParamSpec


@register_model(ModelSpec(
    key="ridge", label="Ridge Regression", family="scikit-learn",
    task="tabular_regression", description="Hồi quy tuyến tính với regularization L2; baseline nhanh.",
    params=[
        ParamSpec(key="alpha", label="Regularization alpha", kind="float", default=1.0,
                  min=0, max=1000, step=0.1, description="Alpha càng cao regularization càng mạnh.",
                  search_values=[0.01, 0.1, 1, 10, 100]),
    ],
))
def build_ridge(params: dict, seed: int):
    return Ridge(**params)


@register_model(ModelSpec(
    key="random_forest", label="Random Forest Regressor", family="scikit-learn",
    task="tabular_regression", description="Tập hợp nhiều cây hồi quy; học quan hệ phi tuyến.",
    params=[
        ParamSpec(key="n_estimators", label="Số cây", kind="int", default=100,
                  min=10, max=500, step=10, description="Tăng số cây để ổn định, nhưng train lâu hơn.",
                  search_values=[50, 100, 200]),
        ParamSpec(key="max_depth", label="Độ sâu tối đa", kind="int", default=8,
                  min=2, max=40, step=1, description="Cây quá sâu có thể overfit.",
                  search_values=[4, 8, 12, 20]),
        ParamSpec(key="min_samples_leaf", label="Min samples/leaf", kind="int", default=1,
                  min=1, max=50, step=1, description="Số mẫu tối thiểu tại lá.",
                  search_values=[1, 2, 4]),
    ],
))
def build_random_forest(params: dict, seed: int):
    return RandomForestRegressor(**params, random_state=seed, n_jobs=1)
