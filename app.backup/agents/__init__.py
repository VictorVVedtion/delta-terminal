"""
Delta Terminal Agents

Agent 是 Delta Terminal 的核心执行单元，负责处理用户请求并协调各个 Skill 完成任务。

可用 Agents:
- TradingAgent: 交易策略创建和执行 Agent

使用示例:
    from app.agents import TradingAgent, TradingAgentRunner

    # 创建 Agent
    agent = TradingAgent()
    deep_agent = agent.create(wallet_address="0x123")
    result = await deep_agent.run("帮我做多 BTC")

    # 使用 Runner 处理流式请求
    runner = TradingAgentRunner(session_manager)
    async for event in runner.process(session_id, "帮我创建一个 BTC 策略"):
        print(event)
"""

from app.agents.trading import TradingAgent, TradingAgentRunner

__all__ = [
    "TradingAgent",
    "TradingAgentRunner",
]

__version__ = "1.0.0"
