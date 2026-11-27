"""Kiểm tra inventory tối ưu dựa vào validation chứ không lén nhìn demand test.

So sánh cùng forecast+validation với actual test khác nhau: Q phải giữ nguyên.
"""
import numpy as np
import pytest

from app.pipeline.inventory import optimize_inventory
from app.schemas import InventoryOptions


def test_inventory_order_does_not_depend_on_test_labels():
    opts = InventoryOptions(enabled=True, holding_cost=1, stockout_cost=5,
                            scenario_count=50, order_step=2)
    base = dict(val_actual=np.array([10, 12, 11, 9, 8, 14]),
                val_pred=np.array([10, 10, 10, 10, 10, 10]),
                test_pred=np.array([12, 15, 14]), config=opts, seed=7)
    low = optimize_inventory(test_actual=np.array([5, 5, 5]), **base)
    high = optimize_inventory(test_actual=np.array([30, 30, 30]), **base)
    assert low["orders"] == high["orders"]
    assert low["realized_total_cost"] != high["realized_total_cost"]


def test_revenue_needs_explicit_unit_price():
    with pytest.raises(ValueError, match="unit_price"):
        InventoryOptions(enabled=True, demand_unit="revenue", unit_price=None)
