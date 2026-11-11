# src/pipeline.py
# Nhiệm vụ: chạy toàn bộ pipeline từ data -> train -> forecast -> inventory -> evaluation.

import torch
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler
from torch.utils.data import TensorDataset, DataLoader

# Import các module đã có của bạn
from src.data import load_data
from src.models import LSTMModel
from src.train import train_model, save_model
from src.forecast import predict_all
from src.inventory import simulate_inventory_management
from src.evaluation import evaluate_forecasting, evaluate_inventory, plot_forecast, plot_inventory


def make_sequences(X, y, lookback=30):
    """Tạo sliding window: X shape (N, lookback, n_features), y shape (N,)"""
    X_seq, y_seq = [], []
    for i in range(len(X) - lookback):
        X_seq.append(X[i : i + lookback])
        y_seq.append(y[i + lookback])
    return np.array(X_seq, dtype=np.float32), np.array(y_seq, dtype=np.float32)


def run_pipeline(config):
    print("=== BƯỚC 1: LOAD & SPLIT DATA ===")
    # 1. Load data
    df = load_data(config["data_path"])
    print(f"Tổng số dòng: {len(df)}")
    
    # 2. Chia tập theo thời gian (70/15/15)
    n = len(df)
    train_end = int(0.70 * n)
    val_end   = int(0.85 * n)
    
    train_df = df.iloc[:train_end].reset_index(drop=True)
    val_df   = df.iloc[train_end:val_end].reset_index(drop=True)
    test_df  = df.iloc[val_end:].reset_index(drop=True)
    
    print(f"Train: {len(train_df)} | Val: {len(val_df)} | Test: {len(test_df)}")

    # 3. Tách X và y (target = Sales)
    feature_cols = ['DayOfWeek', 'Promo', 'StateHoliday', 'SchoolHoliday', 'Open']
    
    def get_Xy(data):
        # Các cột feature (bỏ Sales)
        X = data[feature_cols].values
        y = data['Sales'].values
        return X, y

    X_train_raw, y_train_raw = get_Xy(train_df)
    X_val_raw,   y_val_raw   = get_Xy(val_df)
    X_test_raw,  y_test_raw  = get_Xy(test_df)

    print("=== BƯỚC 2: SCALE DỮ LIỆU ===")
    # Scale X
    scaler_X = StandardScaler()
    scaler_X.fit(X_train_raw)
    X_train_scaled = scaler_X.transform(X_train_raw)
    X_val_scaled   = scaler_X.transform(X_val_raw)
    X_test_scaled  = scaler_X.transform(X_test_raw)

    # Scale y
    scaler_y = StandardScaler()
    scaler_y.fit(y_train_raw.reshape(-1, 1))
    y_train_scaled = scaler_y.transform(y_train_raw.reshape(-1, 1)).ravel()
    y_val_scaled   = scaler_y.transform(y_val_raw.reshape(-1, 1)).ravel()
    y_test_scaled  = scaler_y.transform(y_test_raw.reshape(-1, 1)).ravel()

    print("=== BƯỚC 3: TẠO SEQUENCES & TRAIN ===")
    lookback = config.get("lookback", 30)
    
    X_train_seq, y_train_seq = make_sequences(X_train_scaled, y_train_scaled, lookback)
    X_val_seq,   y_val_seq   = make_sequences(X_val_scaled,   y_val_scaled,   lookback)
    X_test_seq,  y_test_seq  = make_sequences(X_test_scaled,  y_test_scaled,  lookback)
    
    print(f"X_train shape: {X_train_seq.shape}")

    # Khởi tạo model
    model = LSTMModel(
        n_features=len(feature_cols),
        hidden_size=config["hidden_size"],
        num_layers=config["num_layers"],
        dropout=config["dropout"]
    )
    
    # Train
    result = train_model(
        model, 
        torch.tensor(X_train_seq), torch.tensor(y_train_seq), 
        config,
        X_val=torch.tensor(X_val_seq), y_val=torch.tensor(y_val_seq)
    )
    trained_model = result["model"]

    print("=== BƯỚC 4: FORECAST & ĐÁNH GIÁ ===")
    # Dự báo (X_val_seq và X_test_seq ĐÃ SCALE SẴN, nên không truyền scaler_X nữa)
    y_val_pred, y_test_pred = predict_all(
        trained_model, 
        torch.tensor(X_val_seq), torch.tensor(X_test_seq), 
        scaler_X=None, # Đã scale ở trên
        scaler_y=scaler_y, 
        device=config.get("device", "cpu")
    )

    # Tính metrics
    test_metrics = evaluate_forecasting(y_test_raw[lookback:], y_test_pred)
    print("\n--- FORECAST METRICS (TEST) ---")
    for k, v in test_metrics.items():
        print(f"{k}: {v:.4f}" if isinstance(v, float) else f"{k}: {v}")

    # Vẽ biểu đồ forecast
    plot_forecast(y_test_raw[lookback:], y_test_pred, title="LSTM Forecast vs Actual")

    print("\n=== BƯỚC 5: TỐI ƯU TỒN KHO ===")
    # Tính residuals từ tập Validation
    residuals = y_val_raw[lookback:] - y_val_pred

    inv_results = []
    for name, params in config["inventory_scenarios"].items():
        print(f"Đang chạy kịch bản {name}...")
        metrics = simulate_inventory_management(
            initial_inventory=config["initial_inventory"],
            actual_demands=y_test_raw[lookback:],
            forecasts=y_test_pred,
            residuals=residuals,
            h=params['h'],
            p=params['p'],
            max_order=config["max_order"]
        )
        metrics["Scenario"] = name
        inv_results.append(metrics)

    df_inv = evaluate_inventory(inv_results)
    print("\n--- INVENTORY METRICS ---")
    print(df_inv[['Scenario', 'total_cost', 'avg_order', 'stockout_rate', 'service_level']])
    
    # Vẽ biểu đồ inventory
    plot_inventory(df_inv)

    return {
        "model": trained_model,
        "forecast_metrics": test_metrics,
        "inventory_metrics": df_inv
    }