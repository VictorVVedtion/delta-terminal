"""
市场分析 Agent

调用工具获取数据，在输出末尾用 ---card--- 格式指定卡片类型。
ResponseParser 解析后由 CardBuilder 生成完整 A2UI JSON。
"""

from typing import Any, Callable

from app.agent_core import AgentConfig, BaseAgent
from app.agents.market.prompts import load_prompt
from app.skills.market import MarketDataSkill
from app.skills.risk import RiskSkill


class MarketAgent(BaseAgent):
    """
    市场分析 Agent

    架构：
    - 主 Agent 调用工具获取市场数据
    - 在输出末尾用 ---card--- + JSON 指定卡片类型
    - ResponseParser 解析 JSON，CardBuilder 生成完整 A2UI
    - 不使用 return_card 工具，让 ReAct 循环自然结束

    模式：
    - strategy: 策略模式，返回分析 + 卡片
    - chat: 对话模式，只返回分析文字
    """

    name = "market"
    description = "市场分析 Agent"

    def __init__(
        self,
        config: AgentConfig | None = None,
        market_skill: MarketDataSkill | None = None,
        risk_skill: RiskSkill | None = None,
    ):
        super().__init__(config)
        self._market_skill = market_skill or MarketDataSkill()
        self._risk_skill = risk_skill or RiskSkill()
        self._mode = "strategy"

    def get_system_prompt(self, **context: Any) -> str:
        language = context.get("language", "en")
        template_name = f"main_{language}"

        return load_prompt(
            template_name,
            wallet_address=context.get("wallet_address", "unknown"),
            mode=context.get("mode", "strategy"),
        )

    def get_tools(self) -> list[Callable]:
        """只返回数据工具，不包括 return_card"""
        return self._market_skill.get_tools() + self._risk_skill.get_tools()

    def get_subagents(self) -> list[Any]:
        """不使用子 Agent"""
        return []

    def create(self, **context: Any) -> Any:
        """创建 Agent"""
        self._mode = context.get("mode", "strategy")
        return super().create(**context)
