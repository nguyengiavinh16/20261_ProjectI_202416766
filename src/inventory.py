import numpy as np

def calculate_cost(initial_inventory, order_quantity, demand, h=1.0, p=5.0):
    """
    Tính chi phí cho 1 ngày.
    - h: Holding cost (chi phí tồn kho)
    - p: Stockout cost (chi phí thiếu hàng)
    """
    # Hàng dư cuối kỳ
    E_t = max(initial_inventory + order_quantity - demand, 0)
    # Nhu cầu không được đáp ứng
    U_t = max(demand - initial_inventory - order_quantity, 0)
    
    holding_cost = h * E_t
    stockout_cost = p * U_t
    total_cost = holding_cost + stockout_cost
    
    return total_cost, holding_cost, stockout_cost, E_t, U_t

def optimize_order_quantity(initial_inventory, demand_scenarios, h, p, max_order=150):
    """
    Grid search lượng đặt hàng Q tối ưu dựa trên nhiều kịch bản nhu cầu.
    - demand_scenarios: list/array các giá trị nhu cầu khả thi cho ngày hôm đó.
    """
    best_q = 0
    best_expected_cost = float('inf')
    
    # Duyệt Q từ 0 đến max_order
    for q in range(max_order + 1):
        total_cost = 0
        for demand in demand_scenarios:
            cost, _, _, _, _ = calculate_cost(initial_inventory, q, demand, h, p)
            total_cost += cost
        
        expected_cost = total_cost / len(demand_scenarios)
        
        if expected_cost < best_expected_cost:
            best_expected_cost = expected_cost
            best_q = q
            
    return best_q, best_expected_cost

def simulate_inventory_management(initial_inventory, actual_demands, forecasts, residuals, h, p, max_order=150, K=50):
    """
    Mô phỏng quản lý tồn kho qua nhiều ngày.
    - residuals: mảng sai số dự báo từ tập Validation để tạo kịch bản.
    - K: số kịch bản nhu cầu cho mỗi ngày.
    """
    inventory = initial_inventory
    total_cost = 0
    total_holding = 0
    total_stockout = 0
    total_ordered = 0
    stockout_days = 0
    
    n_days = len(actual_demands)
    
    for t in range(n_days):
        # 1. Tạo các kịch bản nhu cầu từ dự báo + sai số ngẫu nhiên
        forecast = forecasts[t]
        # Lấy ngẫu nhiên K sai số từ tập validation
        sampled_residuals = np.random.choice(residuals, size=K, replace=True)
        demand_scenarios = np.maximum(0, forecast + sampled_residuals) # Nhu cầu không âm
        
        # 2. Tối ưu lượng đặt hàng
        q_opt, _ = optimize_order_quantity(inventory, demand_scenarios, h, p, max_order)
        
        # 3. Tính chi phí thực tế (dùng nhu cầu thực tế)
        actual_demand = actual_demands[t]
        cost, hold_cost, stock_cost, E_t, U_t = calculate_cost(inventory, q_opt, actual_demand, h, p)
        
        # 4. Cập nhật tồn kho
        inventory = E_t # Hàng dư cuối kỳ chuyển thành tồn kho đầu kỳ sau
        if U_t > 0:
            stockout_days += 1
            
        total_cost += cost
        total_holding += hold_cost
        total_stockout += stock_cost
        total_ordered += q_opt
        
    metrics = {
        'total_cost': total_cost,
        'avg_holding_cost': total_holding / n_days,
        'avg_stockout_cost': total_stockout / n_days,
        'avg_order': total_ordered / n_days,
        'stockout_rate': stockout_days / n_days
    }
    return metrics