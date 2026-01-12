"""
Market Agent 模块

市场分析 Agent，提供：
- 实时行情分析
- 交易策略建议
- 风险评估

架构：
    MarketUseCase (业务编排)  ← API 入口
        └── MarketAgentRunner (执行器)
            ├── ActionHandler (A2UI action 处理)
            ├── EventHandler (流式事件处理)
            ├── TaskManager (任务状态管理)
            ├── CardBuilder (A2UI 卡片构建)
            └── MarketAgent (Agent 定义)

使用示例:
    # 创建依赖
    runner = MarketAgentRunner()
    usecase = MarketUseCase(runner)

    # 流式对话
    async for event in usecase.chat_stream(session_id, "做多 BTC"):
        print(event)
"""

from app.agents.market.action_handler import ActionHandler, ActionResult
from app.agents.market.agent import MarketAgent
from app.agents.market.cards import CARD_CATALOG, CardBuilder
from app.agents.market.event_handler import EventHandler
from app.agents.market.runner import MarketAgentRunner
from app.agents.market.strategy_builder import StrategyBuilder
from app.agents.market.task_manager import TaskManager
from app.agents.market.usecase import MarketUseCase, SSEConcurrencyError

__all__ = [
    # UseCase (API 入口)
    "MarketUseCase",
    "SSEConcurrencyError",
    # Runner
    "MarketAgentRunner",
    # Handlers
    "ActionHandler",
    "ActionResult",
    "EventHandler",
    "TaskManager",
    # Cards
    "CardBuilder",
    "CARD_CATALOG",
    # Agent
    "MarketAgent",
    # Strategy
    "StrategyBuilder",
]
