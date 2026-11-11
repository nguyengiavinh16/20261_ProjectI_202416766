# src/evaluation.py
# Nhiệm vụ: đánh giá mô hình và chính sách tồn kho.

import numpy as np
import matplotlib.pyplot as plt


# ============================================================
# 1. ĐÁNH GIÁ FORECASTING
# ============================================================
def evaluate_forecasting(y_true, y_pred):
    y_true = np.asarray(y_true, dtype=float).ravel()
    y_pred = np.asarray(y_pred, dtype=float).ravel()

    mask = np.isfinite(y_true) & np.isfinite(y_pred)
    y_true, y_pred = y_true[mask], y_pred[mask]

    if len(y_true) == 0:
        return {"MAE": np.nan, "RMSE": np.nan, "WAPE_pct": np.nan, "n": 0}

    diff = y_true - y_pred
    mae  = np.mean(np.abs(diff))
    rmse = np.sqrt(np.mean(diff ** 2))
    denom = np.sum(np.abs(y_true))
    wape  = 100 * np.sum(np.abs(diff)) / denom if denom > 0 else np.nan

    return {"MAE": float(mae), "RMSE": float(rmse),
            "WAPE_pct": float(wape), "n": int(len(y_true))}


# ============================================================
# 2. ĐÁNH GIÁ INVENTORY
# ============================================================
def evaluate_inventory(simulation_results):
    import pandas as pd

    if isinstance(simulation_results, dict):
        simulation_results = [simulation_results]

    df = pd.DataFrame(simulation_results)

    if "service_level" not in df.columns and "stockout_rate" in df.columns:
        df["service_level"] = 1 - df["stockout_rate"]

    if {"avg_holding_cost", "avg_stockout_cost"}.issubset(df.columns):
        total = df["avg_holding_cost"] + df["avg_stockout_cost"]
        with np.errstate(divide="ignore", invalid="ignore"):
            df["holding_share_pct"]  = np.where(total > 0, 100 * df["avg_holding_cost"]  / total, np.nan)
            df["stockout_share_pct"] = np.where(total > 0, 100 * df["avg_stockout_cost"] / total, np.nan)

    return df


# ============================================================
# 3. TRỰC QUAN HÓA — FORECASTING
# ============================================================
def plot_forecast(y_true, y_pred, title="Forecast vs Actual", save_path=None):
    """
    Vẽ đường Actual vs Predicted theo thời gian (index).
    """
    y_true = np.asarray(y_true).ravel()
    y_pred = np.asarray(y_pred).ravel()

    plt.figure(figsize=(14, 5))
    plt.plot(y_true, label="Actual",    color="black", linewidth=1.4)
    plt.plot(y_pred, label="Predicted", color="orange", linewidth=1.4, alpha=0.85)
    plt.title(title)
    plt.xlabel("Sample (theo thời gian)")
    plt.ylabel("Sales")
    plt.legend()
    plt.grid(linestyle="--", alpha=0.5)
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, dpi=150)
    plt.show()


def plot_residuals(y_true, y_pred, title="Residuals distribution", save_path=None):
    """
    Vẽ histogram residuals + đường 0 để kiểm tra bias.
    """
    y_true = np.asarray(y_true).ravel()
    y_pred = np.asarray(y_pred).ravel()
    residuals = y_true - y_pred

    plt.figure(figsize=(9, 4))
    plt.hist(residuals, bins=40, color="steelblue", edgecolor="white")
    plt.axvline(0, color="red", linestyle="--", label="Zero")
    plt.axvline(residuals.mean(), color="green", linestyle="--",
                label=f"Mean={residuals.mean():.1f}")
    plt.title(title)
    plt.xlabel("Residual (Actual − Predicted)")
    plt.ylabel("Count")
    plt.legend()
    plt.grid(linestyle="--", alpha=0.4)
    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, dpi=150)
    plt.show()


# ============================================================
# 4. TRỰC QUAN HÓA — INVENTORY
# ============================================================
def plot_inventory(df, save_path=None):
    """
    Vẽ 2 biểu đồ cạnh nhau cho kết quả inventory:
      - Trái : Holding cost vs Stockout cost theo kịch bản
      - Phải : Stockout rate + Service level
    """
    import pandas as pd

    if not isinstance(df, pd.DataFrame):
        df = evaluate_inventory(df)

    fig, axes = plt.subplots(1, 2, figsize=(14, 5))

    # --- Trái: chi phí holding / stockout ---
    x = np.arange(len(df))
    width = 0.38
    axes[0].bar(x - width/2, df["avg_holding_cost"],  width,
                label="Holding",  color="steelblue")
    axes[0].bar(x + width/2, df["avg_stockout_cost"], width,
                label="Stockout", color="salmon")
    axes[0].set_xticks(x)
    axes[0].set_xticklabels(df["Scenario"], rotation=15)
    axes[0].set_ylabel("Chi phí trung bình / ngày")
    axes[0].set_title("Chi phí tồn kho theo kịch bản")
    axes[0].legend()
    axes[0].grid(axis="y", linestyle="--", alpha=0.5)

    # --- Phải: stockout rate + service level ---
    axes[1].bar(x - width/2, df["stockout_rate"], width,
                label="Stockout rate", color="tomato")
    if "service_level" in df.columns:
        axes[1].bar(x + width/2, df["service_level"], width,
                    label="Service level", color="seagreen")
    axes[1].set_xticks(x)
    axes[1].set_xticklabels(df["Scenario"], rotation=15)
    axes[1].set_ylim(0, 1)
    axes[1].set_ylabel("Tỷ lệ")
    axes[1].set_title("Stockout rate vs Service level")
    axes[1].legend()
    axes[1].grid(axis="y", linestyle="--", alpha=0.5)

    plt.tight_layout()
    if save_path:
        plt.savefig(save_path, dpi=150)
    plt.show()