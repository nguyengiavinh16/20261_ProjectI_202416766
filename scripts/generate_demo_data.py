"""Sinh dataset DEMO hoàn toàn giả lập để thử app, không cố định dataset của user.

Cách chạy: python scripts/generate_demo_data.py
Kết quả: samples/demo_demand.csv với 3 Store, ngày trùng giữa các Store.
Cần lọc theo Store=1/2/3 khi chạy time_series_forecasting.

Cột Sales là doanh thu; UnitsSold mới là số lượng hàng. Đừng tối ưu tồn kho
trực tiếp từ Sales mà không định nghĩa quy đổi revenue_to_units.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
import pandas as pd


def generate(days: int = 250, stores: int = 3, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    dates = pd.date_range("2025-01-01", periods=days, freq="D")
    rows = []
    for store in range(1, stores + 1):
        for i, day in enumerate(dates):
            promo = int(rng.random() < .25)
            holiday = "a" if day.month == 1 and day.day == 1 else "0"
            open_shop = int(day.weekday() != 6)
            season = 9 * np.sin(i / 24)
            base_units = 65 + store * 10 + season + promo * 20 + rng.normal(0, 6)
            units = int(max(0, round(base_units * open_shop)))
            price = 12 + store
            sales = float(round(units * price * rng.uniform(.95, 1.05), 2))
            rows.append({"Date": day.strftime("%Y-%m-%d"), "Store": store,
                         "DayOfWeek": day.weekday() + 1, "Promo": promo,
                         "StateHoliday": holiday, "Open": open_shop,
                         "UnitsSold": units, "Sales": sales})
    return pd.DataFrame(rows)


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    output = root / "samples" / "demo_demand.csv"
    output.parent.mkdir(exist_ok=True)
    data = generate()
    data.to_csv(output, index=False)
    print(f"Created {output}, rows={len(data)}")
