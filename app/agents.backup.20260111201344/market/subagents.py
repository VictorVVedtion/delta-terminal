"""
Trading Agent 子 Agent 配置

设计：
- analysis-agent: 市场数据和风险分析
- a2ui-generator-agent: 动态生成 A2UI JSON（基于 proto schema）
"""

from app.agent_core import SubAgentConfig
from app.agents.market.prompts import load_prompt
from app.skills.market import MarketDataSkill
from app.skills.risk import RiskSkill


def create_analysis_subagent(
    market_skill: MarketDataSkill | None = None,
    risk_skill: RiskSkill | None = None,
) -> SubAgentConfig:
    """
    市场分析 SubAgent

    职责：
    - 获取市场数据（价格、资金费率、订单簿）
    - 计算风险指标（爆仓价、止盈止损）

    合并了原来的 market-agent 和 risk-agent。
    """
    market = market_skill or MarketDataSkill()
    risk = risk_skill or RiskSkill()

    # 合并工具
    tools = market.get_tools() + risk.get_tools()

    return SubAgentConfig(
        name="analysis-agent",
        description=(
            "获取市场数据并计算风险指标。"
            "当需要查询价格、资金费率、计算爆仓价格或建议止盈止损时调用。"
        ),
        system_prompt=load_prompt("analysis"),
        tools=tools,
        # model="qwen/qwen3-max",
        model="google/gemini-3-flash-preview",
        # model="x-ai/grok-4.1-fast",
        temperature=0.1,
    )
