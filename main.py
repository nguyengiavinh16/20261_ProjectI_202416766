# main.py
import torch
from src.pipeline import run_pipeline

config = {
    # Đường dẫn file CSV gốc (chú ý dùng đúng file raw)
    "data_path": r"C:\Users\admin\Pictures\20261_ProjectI_202416766\data\raw\raw_data.csv",
    
    # Cấu hình mô hình
    "lookback": 30,
    "hidden_size": 32,
    "num_layers": 2,
    "dropout": 0.2,
    
    # Cấu hình train
    "epochs": 80,
    "lr": 1e-3,
    "batch_size": 32,
    "patience": 15,
    "device": "cuda" if torch.cuda.is_available() else "cpu",
    
    # Cấu hình tồn kho
    "initial_inventory": 5000,
    "max_order": 15000,
    "inventory_scenarios": {
        'A (h=1, p=1)':  {'h': 1, 'p': 1},
        'B (h=1, p=2)':  {'h': 1, 'p': 2},
        'C (h=1, p=5)':  {'h': 1, 'p': 5},
        'D (h=1, p=10)': {'h': 1, 'p': 10},
        'E (h=2, p=5)':  {'h': 2, 'p': 5},
    }
}

if __name__ == "__main__":
    results = run_pipeline(config)
    print("\n✅ Pipeline hoàn tất!")