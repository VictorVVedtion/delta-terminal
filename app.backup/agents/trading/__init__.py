"""
Trading Agent 模块

Delta Terminal 的核心交易 Agent，负责：
- 交易策略创建和配置
- 市场分析和信号生成
- 订单执行和风险管理
- A2UI 卡片交互

核心组件:
- TradingAgent: Agent 定义，包含系统提示词和工具配置
- TradingAgentRunner: Agent 运行器，处理用户请求和流式响应
- ActionHandler: A2UI Action 处理器

使用示例:
    from app.agents.trading import TradingAgent, TradingAgentRunner

    # 方式 1: 直接使用 Agent
    agent = TradingAgent()
    deep_agent = agent.create(wallet_address="0x123", mode="strategy")
    result = await deep_agent.run("帮我做多 BTC")

    # 方式 2: 使用 Runner（推荐，支持会话管理）
    runner = TradingAgentRunner(session_manager)
    response = await runner.process(
        session_id="session_123",
        user_input="帮我创建一个 BTC 策略",
        wallet_address="0x123",
        model="deepseek",
        mode="strategy"
    )
"""

from app.agents.trading.agent import TradingAgent
from app.agents.trading.runner import TradingAgentRunner
from app.agents.trading.action_handler import ActionHandler, ActionResult

__all__ = [
    "TradingAgent",
    "TradingAgentRunner",
    "ActionHandler",
    "ActionResult",
]
