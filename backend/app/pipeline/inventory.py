"""Tối ưu số lượng đặt hàng Q sau dự báo (optional inventory optimization).

Khác hyperparameter search: khâu này KHÔNG sửa model. Nó sử dụng forecast,
residual validation và Monte-Carlo residual bootstrap (mặc định 50 scenarios)
để tối thiểu hóa expected holding + stockout cost bằng integer grid search.

Yêu cầu nghiệp vụ:
- Nếu target là số units: demand_unit='units'.
- Nếu target là doanh thu: cung cấp unit_price; demand=Sales / unit_price.
- Residuals lấy từ validation; TUYỆT ĐỐI không chọn Q theo demand của test.
- Chi phí trên test chỉ dùng để báo cáo sau khi đã chọn Q.

Thay đổi objective/cost model: tập trung chỉnh hàm order_cost() bên dưới.
"""
from __future__ import annotations

import math

import numpy as np

from app.schemas import InventoryOptions


def order_cost(quantity: float, demand: np.ndarray, holding_cost: float, stockout_cost: float) -> np.ndarray:
    """cost(Q,D)=holding*max(Q-D,0)+stockout*max(D-Q,0)."""
    return holding_cost * np.maximum(quantity - demand, 0) + stockout_cost * np.maximum(demand - quantity, 0)


def optimize_inventory(
    val_actual: np.ndarray, val_pred: np.ndarray,
    test_actual: np.ndarray, test_pred: np.ndarray,
    config: InventoryOptions, seed: int,
) -> dict:
    conversion = float(config.unit_price) if config.demand_unit == "revenue" else 1.0
    val_residual = (np.asarray(val_actual) - np.asarray(val_pred)) / conversion
    actual = np.maximum(0.0, np.asarray(test_actual, dtype=float) / conversion)
    forecasts = np.maximum(0.0, np.asarray(test_pred, dtype=float) / conversion)
    rng = np.random.default_rng(seed)
    choices = []
    exp_costs = []
    realized_costs = []
    holding_total = 0.0
    stockout_total = 0.0
    stockout_days = 0
    step = config.order_step
    for forecast, real in zip(forecasts, actual):
        residuals = rng.choice(val_residual, size=config.scenario_count, replace=True)
        scenarios = np.maximum(0, forecast + residuals)
        max_quantity = max(float(scenarios.max()), float(forecast))
        count = int(math.ceil(max_quantity / step)) + 2
        if count > 20000:
            raise ValueError("Grid tồn kho có >20.000 ứng viên/ngày; hãy tăng order_step.")
        grid = np.arange(count, dtype=np.float64) * step
        costs = order_cost(grid[:, None], scenarios[None, :], config.holding_cost, config.stockout_cost)
        scores = costs.mean(axis=1)
        index = int(scores.argmin())
        q = float(grid[index])
        choices.append(q)
        exp_costs.append(float(scores[index]))
        hold = config.holding_cost * max(q - real, 0)
        short = config.stockout_cost * max(real - q, 0)
        holding_total += hold
        stockout_total += short
        stockout_days += bool(real > q)
        realized_costs.append(float(hold + short))
    return {
        "orders": choices,
        "estimated_expected_total_cost": float(sum(exp_costs)),
        "realized_total_cost": float(sum(realized_costs)),
        "realized_holding_cost": float(holding_total),
        "realized_stockout_cost": float(stockout_total),
        "realized_stockout_rate": float(stockout_days / len(choices)),
        "scenario_count": config.scenario_count,
        "unit_interpretation": "units" if conversion == 1 and config.demand_unit == "units" else "revenue_converted_to_units",
        "note": "Q được quyết định từ dự báo+residual validation; actual test chỉ dùng đánh giá chi phí sau đó.",
    }
