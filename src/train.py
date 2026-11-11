# src/train.py
# Nhiệm vụ: huấn luyện và lưu model.

import torch
import torch.nn as nn
from torch.utils.data import TensorDataset, DataLoader
from pathlib import Path


def train_model(model, X_train, y_train, config,
                X_val=None, y_val=None):
    """
    Huấn luyện model LSTM.

    Tham số
    -------
    model : torch.nn.Module
        Model đã khởi tạo sẵn (VD: LSTMModel(n_features=5, ...)).
    X_train, y_train : torch.Tensor
        Đã scale sẵn.
    config : dict
        epochs, lr, batch_size, patience, device
    X_val, y_val : torch.Tensor hoặc None
        Nếu có → theo dõi val loss + early stopping.

    Trả về
    ------
    dict: model, best_val_loss, train_losses, val_losses, stopped_epoch
    """
    device     = config.get("device", "cpu")
    epochs     = config["epochs"]
    lr         = config["lr"]
    batch_size = config["batch_size"]
    patience   = config["patience"]

    model = model.to(device)

    # 2. Loss function và optimizer
    criterion = nn.MSELoss()
    optimizer = torch.optim.Adam(model.parameters(), lr=lr)

    train_loader = DataLoader(
        TensorDataset(X_train.float(), y_train.float()),
        batch_size=batch_size, shuffle=True,
    )
    has_val = X_val is not None and y_val is not None
    if has_val:
        val_loader = DataLoader(
            TensorDataset(X_val.float(), y_val.float()),
            batch_size=batch_size, shuffle=False,
        )

    # 3. Huấn luyện theo epoch và batch
    train_losses, val_losses = [], []
    best_val = float("inf")
    best_state = None
    wait = 0
    stopped_epoch = 0

    for epoch in range(1, epochs + 1):
        # --- train ---
        model.train()
        total = 0.0
        for xb, yb in train_loader:
            xb, yb = xb.to(device), yb.to(device)
            optimizer.zero_grad()
            loss = criterion(model(xb), yb)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
            optimizer.step()
            total += loss.item() * len(xb)
        train_loss = total / len(X_train)
        train_losses.append(train_loss)

        # 4. Theo dõi validation loss
        if has_val:
            model.eval()
            v_sum = 0.0
            with torch.no_grad():
                for xb, yb in val_loader:
                    xb, yb = xb.to(device), yb.to(device)
                    v_sum += criterion(model(xb), yb).item() * len(xb)
            val_loss = v_sum / len(X_val)
            val_losses.append(val_loss)
            monitor = val_loss
        else:
            monitor = train_loss

        stopped_epoch = epoch
        if epoch == 1 or epoch % 10 == 0 or epoch == epochs:
            msg = f"Epoch {epoch:3d} | train={train_loss:.4f}"
            if has_val:
                msg += f" | val={val_loss:.4f}"
            print(msg)

        # 5. Lưu model tốt nhất
        if monitor < best_val:
            best_val = monitor
            best_state = {k: v.clone() for k, v in model.state_dict().items()}
            wait = 0
        else:
            wait += 1
            if has_val and wait >= patience:
                print(f"⏹ Early stopping tại epoch {epoch} | best={best_val:.4f}")
                break

    if best_state is not None:
        model.load_state_dict(best_state)
    model.eval()

    return {
        "model": model,
        "best_val_loss": float(best_val),
        "train_losses": train_losses,
        "val_losses": val_losses,
        "stopped_epoch": stopped_epoch,
    }


def save_model(model, path):
    """Lưu model ra file .pt"""
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    torch.save(model.state_dict(), path)
    print(f"✅ Đã lưu model → {path}")