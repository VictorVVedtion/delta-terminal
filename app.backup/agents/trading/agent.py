"""
Trading Agent 定义

Delta Terminal 的核心交易 Agent，负责处理交易策略创建、市场分析和订单执行。

架构：
- 主 Agent 调用工具获取市场数据和执行交易
- 在输出末尾用 ---card--- + JSON 指定卡片类型
- ResponseParser 解析 JSON，CardBuilder 生成完整 A2UI
- 支持 strategy 和 chat 两种模式

模式：
- strategy: 策略模式，返回分析 + A2UI 卡片
- chat: 对话模式，只返回分析文字
"""

import logging
from typing import Any, Callable, List, Optional

from app.agent_core import AgentConfig, BaseAgent
from app.agent_core.types import SubAgentConfig
from app.agents.trading.prompts import load_prompt
from app.skills import SkillRegistry

logger = logging.getLogger(__name__)


class TradingAgent(BaseAgent):
    """
    Trading Agent - Delta Terminal 核心交易 Agent

    职责：
    1. 交易策略创建和配置
    2. 市场行情分析
    3. 模拟交易/实盘交易执行
    4. 风险评估和管理
    5. A2UI 卡片交互

    工具来源：
    - market_data: 市场数据获取（价格、K线、技术指标）
    - trading: 交易执行（下单、撤单、查询持仓）
    - risk: 风险管理（爆仓价计算、风险评估）
    - card: A2UI 卡片生成

    示例:
        agent = TradingAgent()
        deep_agent = agent.create(
            wallet_address="0x123",
            mode="strategy",
            language="zh"
        )
        result = await deep_agent.run("帮我做多 BTC 1000U 10倍杠杆")
    """

    name = "trading"
    description = "交易策略创建和执行 Agent"

    # 可用的技能列表
    SKILL_NAMES: List[str] = ["market", "trading", "risk", "card"]

    def __init__(
        self,
        config: Optional[AgentConfig] = None,
        skill_names: Optional[List[str]] = None,
    ) -> None:
        """
        初始化 Trading Agent

        Args:
            config: Agent 配置，如果为 None 则使用默认值
            skill_names: 要加载的技能名称列表，默认加载所有可用技能
        """
        super().__init__(config)
        self._skill_names = skill_names or self.SKILL_NAMES
        self._mode = "strategy"
        self._cached_tools: Optional[List[Callable]] = None

    def get_system_prompt(self, **context: Any) -> str:
        """
        获取系统提示词

        根据上下文动态生成系统提示词，支持多语言和不同模式。

        Args:
            **context: 上下文参数
                - language: 语言 (zh/en)，默认 zh
                - wallet_address: 钱包地址
                - mode: 模式 (strategy/chat)，默认 strategy
                - account_balance: 账户余额，默认 10000 USD

        Returns:
            渲染后的系统提示词
        """
        language = context.get("language", "zh")
        template_name = f"main_{language}"

        return load_prompt(
            template_name,
            wallet_address=context.get("wallet_address", "unknown"),
            mode=context.get("mode", "strategy"),
            account_balance=context.get("account_balance", 10000),
        )

    def get_tools(self) -> List[Callable]:
        """
        获取 Agent 可用的工具列表

        组合多个 Skill 的工具：
        - market: 市场数据获取
        - trading: 交易执行
        - risk: 风险管理
        - card: A2UI 卡片生成

        Returns:
            工具函数列表
        """
        if self._cached_tools is not None:
            return self._cached_tools

        tools: List[Callable] = []

        for skill_name in self._skill_names:
            try:
                skill = SkillRegistry.get_or_none(skill_name)
                if skill:
                    skill_tools = skill.get_tools()
                    tools.extend(skill_tools)
                    logger.debug(
                        f"[TradingAgent] 加载技能 {skill_name}: {len(skill_tools)} 个工具"
                    )
                else:
                    logger.warning(f"[TradingAgent] 技能 {skill_name} 未注册")
            except Exception as e:
                logger.error(f"[TradingAgent] 加载技能 {skill_name} 失败: {e}")

        self._cached_tools = tools
        logger.info(f"[TradingAgent] 共加载 {len(tools)} 个工具")

        return tools

    def get_subagents(self) -> List[SubAgentConfig]:
        """
        获取子 Agent 配置

        TradingAgent 可以委托给以下子 Agent：
        - market: 市场分析专家
        - risk: 风险评估专家

        Returns:
            子 Agent 配置列表
        """
        return [
            SubAgentConfig(
                name="market_analyst",
                description="市场分析专家，负责技术分析和趋势判断",
                agent_class="app.agents.trading.subagents.MarketAnalystAgent",
                trigger_keywords=["分析", "趋势", "行情", "走势", "支撑", "阻力"],
                priority=1,
            ),
            SubAgentConfig(
                name="risk_assessor",
                description="风险评估专家，负责计算爆仓价和风险等级",
                agent_class="app.agents.trading.subagents.RiskAssessorAgent",
                trigger_keywords=["风险", "爆仓", "止损", "止盈", "仓位"],
                priority=2,
            ),
        ]

    def create(self, **context: Any) -> Any:
        """
        创建 Agent 实例

        Args:
            **context: 创建上下文
                - wallet_address: 钱包地址
                - mode: 模式 (strategy/chat)
                - language: 语言 (zh/en)

        Returns:
            DeepAgentWrapper 实例
        """
        self._mode = context.get("mode", "strategy")
        return super().create(**context)

    def reset_tool_cache(self) -> None:
        """重置工具缓存，强制重新加载"""
        self._cached_tools = None


# =============================================================================
# 便捷工厂函数
# =============================================================================


def create_trading_agent(
    model: str = "deepseek/deepseek-chat-v3-0324",
    **kwargs: Any,
) -> TradingAgent:
    """
    创建 TradingAgent 实例

    Args:
        model: LLM 模型标识
        **kwargs: 其他配置参数

    Returns:
        TradingAgent 实例
    """
    from app.agent_core import LLMConfig

    config = AgentConfig(
        name="trading",
        description="交易策略创建和执行 Agent",
        llm_config=LLMConfig(model=model),
    )

    return TradingAgent(config=config, **kwargs)
