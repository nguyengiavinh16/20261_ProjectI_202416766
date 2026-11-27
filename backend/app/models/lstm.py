"""PyTorch LSTM đa biến cho chuỗi thời gian, đăng ký model bằng MODEL_SPEC.

Chức năng:
- Nhận windows X shape [samples, lookback, encoded_features] và target chuẩn hóa.
- LSTM nhiều tầng -> linear head -> một giá trị target tại horizon đã chọn.
- Adam, gradient clipping, early stopping trên validation MSE; checkpoint tốt nhất.
- Trả predictions inverse-scale và training history để trực quan hóa.

THAY MODEL DỄ DÀNG:
- Sửa mạng ForecastNet (thêm GRU/attention/head) để thay kiến trúc.
- Thêm/bớt siêu tham số trong MODEL_SPEC.params và đọc ở train_lstm().
- API và frontend tự cập nhật danh sách tham số theo MODEL_SPEC.
- File này không mở CSV, không biết tên cột Sales/Promo; dữ liệu đi qua pipeline.

Ghi chú: torch được import chậm; nếu chưa cài, các baseline vẫn hoạt động.
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import numpy as np

from app.models.registry import register_model
from app.schemas import ModelSpec, ParamSpec


@register_model(ModelSpec(
    key="lstm", label="LSTM (PyTorch)", family="pytorch", task="time_series_forecasting",
    description="LSTM nhiều tầng, lookback và horizon được cấu hình tại Data Settings.",
    params=[
        ParamSpec(key="hidden_size", label="Hidden units", kind="int", default=32,
            min=8, max=256, step=8, description="Kích thước vector trạng thái ẩn.",
            search_values=[16, 32, 64, 128]),
        ParamSpec(key="num_layers", label="Số lớp LSTM", kind="int", default=2,
            min=1, max=4, step=1, description="Số tầng recurrent stack.",
            search_values=[1, 2, 3]),
        ParamSpec(key="dropout", label="Dropout", kind="float", default=0.2,
            min=0, max=0.8, step=0.05, description="Dropout giữa các tầng (num_layers=1 => không có dropout giữa tầng).",
            search_values=[0.0, 0.2, 0.4]),
        ParamSpec(key="epochs", label="Max epochs", kind="int", default=80,
            min=2, max=200, step=1, description="Huấn luyện tối đa; early stopping có thể dừng sớm.",
            search_values=[]),
        ParamSpec(key="batch_size", label="Batch size", kind="int", default=32,
            min=8, max=256, step=8, description="Số chuỗi xử lý mỗi cập nhật gradient.",
            search_values=[16, 32, 64]),
        ParamSpec(key="learning_rate", label="Learning rate", kind="float", default=0.001,
            min=0.00001, max=0.1, step=0.0001, description="Tốc độ học của Adam.",
            search_values=[0.0003, 0.001, 0.003]),
        ParamSpec(key="patience", label="Early stopping patience", kind="int", default=12,
            min=2, max=50, step=1, description="Số epochs không cải thiện trước khi dừng.",
            search_values=[]),
        ParamSpec(key="gradient_clip", label="Gradient clip norm", kind="float", default=1.0,
            min=0.1, max=10, step=0.1, description="Giới hạn norm gradient tránh exploding gradients.",
            search_values=[]),
    ],
))
def train_lstm(data: Any, params: dict, seed: int) -> "LSTMOutput":
    """Dùng train+validation sẵn có trong SequenceData, tuyệt đối không fit test."""
    try:
        import torch
        from torch import nn
        from torch.utils.data import DataLoader, TensorDataset
    except ImportError as exc:
        raise RuntimeError("Chưa cài PyTorch. Chạy pip install -r requirements-lstm.txt") from exc

    np.random.seed(seed)
    torch.manual_seed(seed)
    # CPU mặc định: dễ tái lập, chạy Docker không cần NVIDIA runtime.
    torch.set_num_threads(min(4, torch.get_num_threads()))

    class ForecastNet(nn.Module):
        def __init__(self, input_size: int):
            super().__init__()
            self.rnn = nn.LSTM(
                input_size=input_size,
                hidden_size=params["hidden_size"],
                num_layers=params["num_layers"],
                dropout=params["dropout"] if params["num_layers"] > 1 else 0.0,
                batch_first=True,
            )
            self.output = nn.Linear(params["hidden_size"], 1)

        def forward(self, x):
            sequence, _ = self.rnn(x)
            return self.output(sequence[:, -1, :]).squeeze(-1)

    model = ForecastNet(data.x_train.shape[-1])
    optimizer = torch.optim.Adam(model.parameters(), lr=params["learning_rate"])
    loss_fn = nn.MSELoss()
    generator = torch.Generator().manual_seed(seed)
    loader = DataLoader(
        TensorDataset(torch.tensor(data.x_train), torch.tensor(data.y_train_scaled)),
        batch_size=params["batch_size"], shuffle=True, generator=generator,
    )
    val_x = torch.tensor(data.x_val)
    val_y = torch.tensor(data.y_val_scaled)
    best_loss = float("inf")
    best_weights = None
    patience_count = 0
    history = []
    for epoch in range(params["epochs"]):
        model.train()
        weighted_loss, count = 0.0, 0
        for x_batch, y_batch in loader:
            optimizer.zero_grad(set_to_none=True)
            prediction = model(x_batch)
            loss = loss_fn(prediction, y_batch)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), params["gradient_clip"])
            optimizer.step()
            weighted_loss += float(loss.item()) * len(x_batch)
            count += len(x_batch)
        model.eval()
        with torch.no_grad():
            val_loss = float(loss_fn(model(val_x), val_y).item())
        history.append({"epoch": epoch + 1, "train_mse": weighted_loss / max(count, 1), "val_mse": val_loss})
        if val_loss < best_loss - 1e-7:
            best_loss = val_loss
            best_weights = {key: value.detach().clone() for key, value in model.state_dict().items()}
            patience_count = 0
        else:
            patience_count += 1
        if patience_count >= params["patience"]:
            break
    assert best_weights is not None
    model.load_state_dict(best_weights)
    model.eval()
    with torch.no_grad():
        val_scaled = model(torch.tensor(data.x_val)).numpy()
        test_scaled = model(torch.tensor(data.x_test)).numpy()
    scaler = data.target_scaler
    val_pred = scaler.inverse_transform(val_scaled.reshape(-1, 1)).ravel()
    test_pred = scaler.inverse_transform(test_scaled.reshape(-1, 1)).ravel()
    return LSTMOutput(
        val_pred=val_pred, test_pred=test_pred, history=history,
        state_dict=best_weights,
        architecture={"input_size": int(data.x_train.shape[-1]), **params},
    )


@dataclass
class LSTMOutput:
    val_pred: np.ndarray
    test_pred: np.ndarray
    history: list[dict]
    state_dict: dict
    architecture: dict
