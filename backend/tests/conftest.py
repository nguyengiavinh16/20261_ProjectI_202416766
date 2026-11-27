"""Pytest fixtures: mỗi test có workspace riêng, dataset giả không phụ thuộc file thật.

Vai trò: không chạm dữ liệu user hoặc runtime_data thật khi chạy pytest.
"""
from __future__ import annotations

import pytest

from app.config import Settings
from app.data_store import DatasetStore


@pytest.fixture
def settings(tmp_path):
    return Settings(data_dir=tmp_path / "runtime", max_upload_mb=5, max_workers=1,
                    allowed_origins=("http://localhost:5173",))


@pytest.fixture
def store(settings):
    return DatasetStore(settings)


@pytest.fixture
def dataset_id(store):
    import numpy as np
    import pandas as pd
    rng = np.random.default_rng(123)
    n = 150
    days = pd.date_range("2025-01-01", periods=n, freq="D")
    data = pd.DataFrame({"Date": days.strftime("%Y-%m-%d"), "Store": 1,
                         "Promo": rng.integers(0, 2, size=n),
                         "Holiday": ["a" if i % 12 == 0 else "0" for i in range(n)],
                         "Units": np.arange(n) % 20 + 20 + rng.normal(0, 2, size=n),
                         "Sales": np.arange(n) * .5 + 100 + rng.normal(0, 4, size=n)})
    return store.save("demo.csv", data.to_csv(index=False).encode())["id"]
