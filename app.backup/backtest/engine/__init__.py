"""
Backtest Engine Components
回测引擎核心组件

包含:
- EventEngine: 事件驱动引擎
- Portfolio: 投资组合管理
- SimulatedExecutionHandler: 模拟执行
- DataHandler: 数据处理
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

__all__ = [
    "EventType",
    "Event",
    "MarketEvent",
    "SignalEvent",
    "OrderEvent",
    "FillEvent",
    "EventEngine",
    "Portfolio",
    "Position",
    "SimulatedExecutionHandler",
    "DataHandler",
]
