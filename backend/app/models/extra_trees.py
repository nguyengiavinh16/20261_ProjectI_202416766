"""VÍ DỤ THÊM MODEL MỚI: ExtraTreesRegressor, không sửa engine/API/React.

Lý do tồn tại file này: minh họa điểm mở rộng Model Registry.
1. Khai báo ModelSpec (nhãn UI, giới hạn, search space) ngay tại đây.
2. Dùng @register_model(spec) trước function build_extra_trees.
3. Registry tự quét file modules; frontend /api/models tự hiển thị model+tham số.

Có thể xóa file này nếu không dùng. Muốn thêm XGBoost/LightGBM:
- Cài dependency vào requirements.txt;
- Tạo file models/xgboost_model.py theo đúng pattern này.
"""
from __future__ import annotations

from sklearn.ensemble import ExtraTreesRegressor

from app.models.registry import register_model
from app.schemas import ModelSpec, ParamSpec


@register_model(ModelSpec(
    key="extra_trees", label="Extra Trees (extension demo)", family="scikit-learn",
    task="tabular_regression",
    description="Mẫu plugin bổ sung tự động vào registry; hồi quy bằng cây ngẫu nhiên cực độ.",
    params=[
        ParamSpec(key="n_estimators", label="Số cây", kind="int", default=100,
                  min=10, max=500, step=10, description="Số cây ExtraTrees.",
                  search_values=[50, 100, 200]),
        ParamSpec(key="max_depth", label="Độ sâu", kind="int", default=8,
                  min=2, max=40, step=1, description="Tối đa chiều sâu của mỗi cây.",
                  search_values=[6, 10, 16]),
    ],
))
def build_extra_trees(params: dict, seed: int):
    return ExtraTreesRegressor(**params, random_state=seed, n_jobs=1)
