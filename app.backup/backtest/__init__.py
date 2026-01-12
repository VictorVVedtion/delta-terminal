"""
Delta Terminal Backtest Module
回测引擎模块 - 事件驱动的量化交易回测系统

主要组件:
- EventEngine: 事件驱动引擎
- Portfolio: 投资组合管理
- SimulatedExecutionHandler: 模拟执行处理
- DataHandler: 历史数据处理
- PerformanceCalculator: 性能指标计算
- RiskCalculator: 风险指标计算
- ReportGenerator: 报告生成器
"""

from app.backtest.engine.event_engine import (
    EventType,
    Event,
    MarketEvent,
    SignalEvent,
    OrderEvent,
    FillEvent,
    EventEngine,
)
from app.backtest.engine.portfolio import Portfolio, Position
from app.backtest.engine.execution import SimulatedExecutionHandler
from app.backtest.engine.data_handler import DataHandler
from app.backtest.metrics.performance import PerformanceCalculator
from app.backtest.metrics.risk import RiskCalculator
from app.backtest.reports.generator import ReportGenerator

__all__ = [
    # Event Engine
    "EventType",
    "Event",
    "MarketEvent",
    "SignalEvent",
    "OrderEvent",
    "FillEvent",
    "EventEngine",
    # Portfolio
    "Portfolio",
    "Position",
    # Execution
    "SimulatedExecutionHandler",
    # Data Handler
    "DataHandler",
    # Metrics
    "PerformanceCalculator",
    "RiskCalculator",
    # Reports
    "ReportGenerator",
]

__version__ = "1.0.0"
