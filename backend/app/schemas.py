"""Hợp đồng dữ liệu giữa React, FastAPI và ML engine (Pydantic v2).

Vai trò:
- Kiểm tra cấu hình ngay trước khi chạy để tránh job lỗi chậm.
- Tách ba quyết định: model_params, hyperparameter_search, inventory.
- Giữ tất cả thông số thí nghiệm trong JSON để tái lập kết quả.

Cách mở rộng:
- Muốn thêm lựa chọn người dùng: thêm field và validation ở đây, cập nhật
  frontend/src/types.ts và thành phần form tương ứng.
- Muốn thêm siêu tham số của model: KHÔNG sửa file này; sửa spec ở models/.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

TaskName = Literal["tabular_regression", "time_series_forecasting"]


class ParamSpec(BaseModel):
    key: str
    label: str
    kind: Literal["int", "float", "bool", "choice"]
    default: Any
    description: str
    min: float | None = None
    max: float | None = None
    step: float | None = None
    choices: list[Any] | None = None
    search_values: list[Any] = Field(default_factory=list)


class ModelSpec(BaseModel):
    key: str
    label: str
    description: str
    task: TaskName
    params: list[ParamSpec]
    family: str


class HyperparameterSearch(BaseModel):
    enabled: bool = False
    method: Literal["random_search"] = "random_search"
    trials: int = Field(default=5, ge=1, le=30)


class InventoryOptions(BaseModel):
    enabled: bool = False
    demand_unit: Literal["units", "revenue"] = "units"
    unit_price: float | None = Field(default=None, gt=0)
    holding_cost: float = Field(default=1.0, ge=0)
    stockout_cost: float = Field(default=5.0, ge=0)
    order_step: int = Field(default=10, ge=1, le=100000)
    scenario_count: int = Field(default=50, ge=10, le=500)

    @model_validator(mode="after")
    def validate_inventory(self) -> "InventoryOptions":
        if self.enabled and self.demand_unit == "revenue" and self.unit_price is None:
            raise ValueError("Cần unit_price > 0 khi đổi doanh thu sang số lượng hàng.")
        if self.enabled and self.holding_cost == 0 and self.stockout_cost == 0:
            raise ValueError("Cần ít nhất một chi phí tồn kho khác 0.")
        return self


class ExperimentRequest(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    model_config = ConfigDict(extra="forbid")
    name: str = Field(default="Untitled experiment", min_length=1, max_length=120)
    dataset_id: str
    task: TaskName
    target_column: str
    feature_columns: list[str] = Field(default_factory=list)
    model_key: str
    model_params: dict[str, Any] = Field(default_factory=dict)
    hyperparameter_search: HyperparameterSearch = Field(default_factory=HyperparameterSearch)
    inventory: InventoryOptions = Field(default_factory=InventoryOptions)
    validation_size: float = Field(default=0.15, ge=0.05, le=0.35)
    test_size: float = Field(default=0.15, ge=0.05, le=0.35)
    seed: int = Field(default=42, ge=0, le=2**31 - 1)
    time_column: str | None = None
    group_column: str | None = None
    group_value: str | None = None
    lookback: int = Field(default=30, ge=2, le=365)
    horizon: int = Field(default=1, ge=1, le=60)
    include_target_history: bool = True

    @model_validator(mode="after")
    def check_consistency(self) -> "ExperimentRequest":
        if self.validation_size + self.test_size >= 0.6:
            raise ValueError("Tổng validation_size + test_size phải nhỏ hơn 0.6.")
        if not self.target_column.strip():
            raise ValueError("Phải chọn cột mục tiêu.")
        if len(self.feature_columns) != len(set(self.feature_columns)):
            raise ValueError("Danh sách feature_columns chứa cột lặp.")
        if self.target_column in self.feature_columns:
            raise ValueError("Không chọn target vào feature_columns; dùng include_target_history cho LSTM.")
        if self.task == "tabular_regression" and not self.feature_columns:
            raise ValueError("Tabular regression cần ít nhất một cột feature.")
        if self.task == "time_series_forecasting" and not self.time_column:
            raise ValueError("Forecast cần time_column để chia dữ liệu theo thời gian.")
        if self.group_column and self.group_value is None:
            raise ValueError("Nếu chọn group_column phải nhập group_value.")
        if self.group_value is not None and not self.group_column:
            raise ValueError("group_value cần group_column tương ứng.")
        if self.inventory.enabled and self.task != "time_series_forecasting":
            raise ValueError("Tối ưu tồn kho hiện chỉ hỗ trợ time_series_forecasting.")
        return self
