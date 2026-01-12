"""
BaseAgent 抽象基类

所有 Agent 的基础接口定义
"""

from abc import ABC, abstractmethod
from typing import Any, Callable

from app.agent_core.types import AgentConfig, SubAgentConfig


class BaseAgent(ABC):
    """
    Agent 抽象基类

    定义所有 Agent 必须实现的接口。子类通过实现这些方法来创建特定类型的 Agent。

    Example:
        class TradingAgent(BaseAgent):
            name = "trading"
            description = "交易参数收集 Agent"

            def get_system_prompt(self, **context) -> str:
                return load_prompt("trading", **context)

            def get_tools(self) -> list[Callable]:
                return [tool1, tool2]

            def get_subagents(self) -> list[SubAgentConfig]:
                return [SubAgentConfig(...)]
    """

    # 子类必须定义的类属性
    name: str = ""
    description: str = ""

    def __init__(self, config: AgentConfig | None = None):
        """
        初始化 Agent

        Args:
            config: Agent 配置，如果为 None 则使用默认配置
        """
        self.config = config or AgentConfig(
            name=self.name,
            description=self.description,
        )

    @abstractmethod
    def get_system_prompt(self, **context: Any) -> str:
        """
        获取 system prompt

        Args:
            **context: 上下文变量，用于模板渲染

        Returns:
            渲染后的 system prompt
        """
        pass

    @abstractmethod
    def get_tools(self) -> list[Callable]:
        """
        获取 Agent 可用的工具列表

        Returns:
            工具函数列表（通常来自 Skills）
        """
        pass

    def get_subagents(self) -> list[SubAgentConfig]:
        """
        获取子 Agent 配置列表

        默认返回空列表（无子 Agent）。
        如果 Agent 需要多 Agent 协作，子类应重写此方法。

        Returns:
            子 Agent 配置列表
        """
        return []

    def create(self, **context: Any) -> Any:
        """
        创建 DeepAgent 实例

        Args:
            **context: 传递给 get_system_prompt 的上下文

        Returns:
            DeepAgent 实例
        """
        from deepagents import create_deep_agent

        from app.agent_core.llm import get_llm, get_subagent_llm

        llm = get_llm(
            model=self.config.model,
            temperature=self.config.temperature,
        )

        # 转换 SubAgentConfig 为 dict 格式，支持独立 LLM 配置
        subagents_dict = []
        for sa in self.get_subagents():
            entry = {
                "name": sa.name,
                "description": sa.description,
                "system_prompt": sa.system_prompt,
                "tools": sa.tools,
            }
            # 如果 SubAgent 指定了独立模型，创建对应的 LLM 实例
            if sa.model is not None:
                entry["model"] = get_subagent_llm(sa.model, sa.temperature)
            subagents_dict.append(entry)

        return create_deep_agent(
            model=llm,
            system_prompt=self.get_system_prompt(**context),
            tools=self.get_tools(),
            subagents=subagents_dict,
            backend=None,  # 禁用默认文件操作工具，减少 prompt 大小
        )
