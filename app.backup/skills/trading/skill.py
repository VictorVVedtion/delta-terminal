"""
交易技能类

将所有交易相关的工具函数整合为统一的技能模块，
便于 AI Agent 发现和调用交易功能。

使用示例:
    from app.skills.trading.skill import TradingSkill
    from app.skills import SkillRegistry

    # 通过注册表获取技能实例
    trading_skill = SkillRegistry.get("trading")

    # 获取所有交易工具
    tools = trading_skill.get_tools()
"""

from typing import Callable, List, Optional, Any, Dict

from app.skills.base import BaseSkill, SkillWithDependencies, register_skill, skill

from .order import ORDER_TOOLS
from .execution import EXECUTION_TOOLS
from .position import POSITION_TOOLS


@register_skill
class TradingSkill(BaseSkill):
    """
    交易技能

    提供完整的交易功能，包括：
    - 订单操作：市价单、限价单、撤单、查询
    - 高级执行：TWAP、冰山订单
    - 持仓管理：查询、平仓、盈亏计算

    Attributes:
        name: 技能名称
        description: 技能描述
        version: 技能版本

    Example:
        from app.skills import SkillRegistry

        # 获取技能实例
        skill = SkillRegistry.get("trading")

        # 获取所有工具
        tools = skill.get_tools()

        # 查看工具数量
        print(f"交易技能提供 {len(tools)} 个工具")
    """

    name = "trading"
    description = "订单执行和持仓管理 - 提供市价单、限价单、TWAP、冰山订单等交易功能"
    version = "1.0.0"

    def __init__(self) -> None:
        """初始化交易技能"""
        super().__init__()
        self._all_tools: List[Callable] = []
        self._tool_categories: Dict[str, List[Callable]] = {
            "order": ORDER_TOOLS,
            "execution": EXECUTION_TOOLS,
            "position": POSITION_TOOLS,
        }

    def get_tools(self) -> List[Callable]:
        """
        返回该技能提供的工具函数列表

        Returns:
            List[Callable]: 包含所有交易工具函数的列表
        """
        if not self._all_tools:
            self._all_tools = (
                ORDER_TOOLS +
                EXECUTION_TOOLS +
                POSITION_TOOLS
            )
        return self._all_tools

    def get_tools_by_category(self, category: str) -> List[Callable]:
        """
        按类别获取工具函数

        Args:
            category: 工具类别
                - "order": 订单操作工具
                - "execution": 高级执行工具
                - "position": 持仓管理工具

        Returns:
            List[Callable]: 指定类别的工具函数列表

        Raises:
            KeyError: 类别不存在时抛出
        """
        if category not in self._tool_categories:
            raise KeyError(
                f"未知的工具类别: {category}，"
                f"可用类别: {list(self._tool_categories.keys())}"
            )
        return self._tool_categories[category]

    def get_order_tools(self) -> List[Callable]:
        """
        获取订单操作工具

        Returns:
            List[Callable]: 订单操作工具列表
                - create_market_order: 创建市价单
                - create_limit_order: 创建限价单
                - cancel_order: 取消订单
                - query_order: 查询订单
                - list_orders: 订单列表
        """
        return ORDER_TOOLS

    def get_execution_tools(self) -> List[Callable]:
        """
        获取高级执行工具

        Returns:
            List[Callable]: 高级执行工具列表
                - execute_twap: TWAP 执行
                - execute_iceberg: 冰山订单执行
                - get_execution_progress: 查询执行进度
                - cancel_execution: 取消执行任务
                - list_executions: 执行任务列表
        """
        return EXECUTION_TOOLS

    def get_position_tools(self) -> List[Callable]:
        """
        获取持仓管理工具

        Returns:
            List[Callable]: 持仓管理工具列表
                - get_positions: 获取持仓
                - close_position: 平仓
                - get_position_pnl: 获取盈亏
                - adjust_position: 调整持仓
                - get_portfolio_summary: 投资组合摘要
        """
        return POSITION_TOOLS

    def initialize(self) -> None:
        """
        技能初始化钩子

        在技能首次被实例化时调用，可用于：
        - 加载配置
        - 建立交易所连接
        - 初始化缓存
        """
        # 预加载工具列表
        self.get_tools()

    def cleanup(self) -> None:
        """
        技能清理钩子

        在技能被注销时调用，可用于：
        - 关闭连接
        - 清理缓存
        - 释放资源
        """
        self._all_tools.clear()

    @property
    def tool_count(self) -> int:
        """获取工具总数"""
        return len(self.get_tools())

    @property
    def categories(self) -> List[str]:
        """获取所有工具类别"""
        return list(self._tool_categories.keys())

    def __repr__(self) -> str:
        return (
            f"<TradingSkill("
            f"name={self.name}, "
            f"tools={self.tool_count}, "
            f"categories={self.categories}"
            f")>"
        )


class TradingSkillWithExchange(SkillWithDependencies):
    """
    支持交易所连接的交易技能

    继承自 SkillWithDependencies，支持依赖注入交易所连接器。
    适用于需要真实执行交易的场景。

    Attributes:
        dependencies: 声明的依赖项

    Example:
        from app.skills.trading.skill import TradingSkillWithExchange

        # 创建带交易所连接的技能
        skill = TradingSkillWithExchange(
            exchange_connector=binance_connector,
            risk_manager=risk_service,
        )
    """

    name = "trading_live"
    description = "实盘交易技能 - 连接真实交易所执行订单"
    version = "1.0.0"

    dependencies = {
        "exchange_connector": object,  # 交易所连接器
        "risk_manager": object,  # 风险管理器
    }

    def __init__(self, **kwargs: Any) -> None:
        """
        初始化实盘交易技能

        Args:
            **kwargs: 依赖注入参数
                - exchange_connector: 交易所连接器实例
                - risk_manager: 风险管理器实例
        """
        super().__init__(**kwargs)
        self._all_tools: List[Callable] = []

    def get_tools(self) -> List[Callable]:
        """
        返回该技能提供的工具函数列表

        Returns:
            List[Callable]: 包含所有交易工具函数的列表
        """
        if not self._all_tools:
            # 在实盘模式下，可以添加额外的安全检查包装
            self._all_tools = (
                ORDER_TOOLS +
                EXECUTION_TOOLS +
                POSITION_TOOLS
            )
        return self._all_tools

    def initialize(self) -> None:
        """初始化实盘交易技能"""
        # 验证依赖是否正确注入
        if not self.get_dependency("exchange_connector"):
            raise RuntimeError("实盘交易技能需要 exchange_connector 依赖")

        # 初始化工具
        self.get_tools()

    def cleanup(self) -> None:
        """清理资源"""
        self._all_tools.clear()


# 便捷函数：获取默认交易技能实例
def get_trading_skill() -> TradingSkill:
    """
    获取默认的交易技能实例

    Returns:
        TradingSkill: 交易技能实例
    """
    from app.skills import SkillRegistry
    return SkillRegistry.get("trading")


# 便捷函数：获取所有交易工具
def get_all_trading_tools() -> List[Callable]:
    """
    获取所有交易工具函数

    Returns:
        List[Callable]: 所有交易工具函数列表
    """
    skill = get_trading_skill()
    return skill.get_tools()
