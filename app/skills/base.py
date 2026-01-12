"""
BaseSkill 抽象基类

所有 Skill 的基础接口定义
"""

from abc import ABC, abstractmethod
from typing import Callable


class BaseSkill(ABC):
    """
    Skill 抽象基类

    Skill 是跨 Agent 共享的可复用能力模块。每个 Skill 封装一组相关的工具函数。

    支持依赖注入：
        class MarketDataSkill(BaseSkill):
            def __init__(self, client: MarketClient):
                self._client = client

            def get_tools(self):
                return [self._create_price_tool()]

    Example:
        # 定义 Skill
        class RiskSkill(BaseSkill):
            name = "risk"
            description = "风险计算"

            def get_tools(self):
                return [calculate_liquidation, suggest_tp_sl]

        # 使用 Skill
        skill = RiskSkill()
        tools = skill.get_tools()

        # 在 Agent 中使用
        class TradingAgent(BaseAgent):
            def get_tools(self):
                return RiskSkill().get_tools() + MarketDataSkill(client).get_tools()
    """

    # 子类必须定义的类属性
    name: str = ""
    description: str = ""

    @abstractmethod
    def get_tools(self) -> list[Callable]:
        """
        获取 Skill 提供的工具列表

        Returns:
            LangChain @tool 装饰的函数列表
        """
        pass

    def get_tool_names(self) -> list[str]:
        """
        获取工具名称列表

        Returns:
            工具名称列表
        """
        return [
            tool.name if hasattr(tool, "name") else tool.__name__
            for tool in self.get_tools()
        ]

    def __repr__(self) -> str:
        return f"<{self.__class__.__name__} name={self.name!r} tools={self.get_tool_names()}>"


class SkillWithDependencies(BaseSkill):
    """
    带依赖注入的 Skill 基类

    用于需要外部依赖（如 API client、数据库连接等）的 Skill。

    Example:
        class MarketDataSkill(SkillWithDependencies):
            name = "market_data"
            dependencies = ["market_client"]

            def __init__(self, market_client: MarketClient):
                self._client = market_client

            def get_tools(self):
                return [self._make_get_price_tool()]

            def _make_get_price_tool(self):
                client = self._client

                @tool
                def get_market_price(symbol: str) -> dict:
                    return client.get_price(symbol)

                return get_market_price
    """

    # 依赖列表，子类应定义
    dependencies: list[str] = []

    def validate_dependencies(self) -> None:
        """
        验证依赖是否已注入

        Raises:
            ValueError: 缺少必需的依赖
        """
        missing = []
        for dep in self.dependencies:
            attr_name = f"_{dep}" if not dep.startswith("_") else dep
            if not hasattr(self, attr_name) or getattr(self, attr_name) is None:
                missing.append(dep)

        if missing:
            raise ValueError(f"Skill '{self.name}' missing dependencies: {missing}")
