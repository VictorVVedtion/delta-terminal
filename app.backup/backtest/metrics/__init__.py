"""
Backtest Metrics Module
回测指标计算模块

包含:
- PerformanceCalculator: 性能指标计算
- RiskCalculator: 风险指标计算
"""

from app.backtest.metrics.performance import (
    PerformanceCalculator,
    calculate_returns,
    calculate_sharpe_ratio,
    calculate_sortino_ratio,
    calculate_max_drawdown,
    calculate_win_rate,
    calculate_profit_factor,
)
from app.backtest.metrics.risk import (
    RiskCalculator,
    calculate_volatility,
    calculate_var,
    calculate_cvar,
)

__all__ = [
    # Performance
    "PerformanceCalculator",
    "calculate_returns",
    "calculate_sharpe_ratio",
    "calculate_sortino_ratio",
    "calculate_max_drawdown",
    "calculate_win_rate",
    "calculate_profit_factor",
    # Risk
    "RiskCalculator",
    "calculate_volatility",
    "calculate_var",
    "calculate_cvar",
]
