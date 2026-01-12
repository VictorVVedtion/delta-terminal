"""
风险管理技能类

整合所有风险管理相关的工具函数，提供统一的技能接口。
"""
from typing import Any, Callable, Dict, List, Optional
import logging

from app.skills.base import BaseSkill, SkillWithDependencies, register_skill, skill

# 导入各模块的工具函数
from app.skills.risk.validation import (
    validate_order,
    check_position_limits,
    check_leverage,
    VALIDATION_TOOLS,
)
from app.skills.risk.monitor import (
    check_daily_loss,
    check_drawdown,
    get_risk_metrics,
    calculate_var,
    MONITOR_TOOLS,
)
from app.skills.risk.alert import (
    create_risk_alert,
    get_active_alerts,
    acknowledge_alert,
    get_alert_summary,
    clear_old_alerts,
    ALERT_TOOLS,
)
from app.skills.risk.emergency import (
    emergency_stop,
    resume_trading,
    get_emergency_status,
    extend_emergency_stop,
    EMERGENCY_TOOLS,
)

logger = logging.getLogger(__name__)


@register_skill
class RiskSkill(BaseSkill):
    """
    风险管理技能

    提供完整的风险管理功能，包括：
    - 订单验证：验证订单是否符合风控限制
    - 仓位检查：检查仓位是否在允许范围内
    - 杠杆检查：验证杠杆设置是否合规
    - 日亏损监控：检查当日亏损是否超限
    - 回撤监控：检查最大回撤是否超限
    - 风险指标：获取综合风险指标概览
    - VaR 计算：计算风险价值
    - 告警管理：创建、获取、确认告警
    - 紧急止损：执行紧急风控操作

    使用示例:

        from app.skills.risk import RiskSkill

        skill = RiskSkill()
        tools = skill.get_tools()

        # 验证订单
        result = await validate_order(
            symbol="BTC/USDT",
            side="buy",
            amount=0.5,
            price=50000,
            user_id="user123"
        )

        # 获取风险指标
        metrics = await get_risk_metrics(user_id="user123")

        # 执行紧急止损
        result = await emergency_stop(
            user_id="user123",
            reason="回撤超限"
        )
    """

    name = "risk"
    description = "风险管理技能 - 提供订单验证、风险监控、告警管理、紧急止损等功能"
    version = "1.0.0"

    def __init__(self) -> None:
        """初始化风险管理技能"""
        super().__init__()
        self._tools: List[Callable] = []
        logger.info(f"初始化风险管理技能: {self.name}")

    def get_tools(self) -> List[Callable]:
        """
        返回该技能提供的所有工具函数

        Returns:
            List[Callable]: 工具函数列表
        """
        if not self._tools:
            # 合并所有模块的工具函数
            self._tools = [
                # 订单验证
                validate_order,
                check_position_limits,
                check_leverage,
                # 风险监控
                check_daily_loss,
                check_drawdown,
                get_risk_metrics,
                calculate_var,
                # 告警管理
                create_risk_alert,
                get_active_alerts,
                acknowledge_alert,
                get_alert_summary,
                clear_old_alerts,
                # 紧急操作
                emergency_stop,
                resume_trading,
                get_emergency_status,
                extend_emergency_stop,
            ]

        return self._tools

    def initialize(self) -> None:
        """
        技能初始化

        可以在这里执行：
        - 连接 Redis
        - 加载风控配置
        - 初始化监控器
        """
        logger.info(f"初始化风险管理技能: {self.name}")
        # TODO: 实现初始化逻辑
        # - 连接 Redis
        # - 加载风控配置
        # - 启动监控器

    def cleanup(self) -> None:
        """
        技能清理

        可以在这里执行：
        - 关闭连接
        - 停止监控器
        - 释放资源
        """
        logger.info(f"清理风险管理技能: {self.name}")
        # TODO: 实现清理逻辑


class RiskValidationSkill(BaseSkill):
    """
    风险验证技能（轻量级）

    仅包含订单验证相关的工具函数。
    适用于只需要验证功能的场景。
    """

    name = "risk_validation"
    description = "风险验证技能 - 提供订单验证、仓位检查、杠杆检查功能"
    version = "1.0.0"

    def get_tools(self) -> List[Callable]:
        """返回验证相关的工具函数"""
        return VALIDATION_TOOLS


class RiskMonitorSkill(BaseSkill):
    """
    风险监控技能（轻量级）

    仅包含风险监控相关的工具函数。
    适用于只需要监控功能的场景。
    """

    name = "risk_monitor"
    description = "风险监控技能 - 提供日亏损检查、回撤监控、VaR 计算功能"
    version = "1.0.0"

    def get_tools(self) -> List[Callable]:
        """返回监控相关的工具函数"""
        return MONITOR_TOOLS


class RiskAlertSkill(BaseSkill):
    """
    风险告警技能（轻量级）

    仅包含告警管理相关的工具函数。
    适用于只需要告警功能的场景。
    """

    name = "risk_alert"
    description = "风险告警技能 - 提供告警创建、获取、确认功能"
    version = "1.0.0"

    def get_tools(self) -> List[Callable]:
        """返回告警相关的工具函数"""
        return ALERT_TOOLS


class RiskEmergencySkill(BaseSkill):
    """
    紧急操作技能（轻量级）

    仅包含紧急操作相关的工具函数。
    适用于只需要紧急止损功能的场景。
    """

    name = "risk_emergency"
    description = "紧急操作技能 - 提供紧急止损、恢复交易功能"
    version = "1.0.0"

    def get_tools(self) -> List[Callable]:
        """返回紧急操作相关的工具函数"""
        return EMERGENCY_TOOLS


# 便捷函数：获取所有风险管理工具
def get_all_risk_tools() -> List[Callable]:
    """
    获取所有风险管理工具函数

    Returns:
        List[Callable]: 所有风险管理工具函数列表
    """
    return (
        VALIDATION_TOOLS +
        MONITOR_TOOLS +
        ALERT_TOOLS +
        EMERGENCY_TOOLS
    )


# 便捷函数：按类别获取工具
def get_risk_tools_by_category(category: str) -> List[Callable]:
    """
    按类别获取风险管理工具函数

    Args:
        category: 类别名称，可选值：
            - validation: 验证工具
            - monitor: 监控工具
            - alert: 告警工具
            - emergency: 紧急操作工具

    Returns:
        List[Callable]: 指定类别的工具函数列表

    Raises:
        ValueError: 如果类别名称无效
    """
    categories = {
        "validation": VALIDATION_TOOLS,
        "monitor": MONITOR_TOOLS,
        "alert": ALERT_TOOLS,
        "emergency": EMERGENCY_TOOLS,
    }

    if category not in categories:
        raise ValueError(f"无效的类别: {category}，可选值: {list(categories.keys())}")

    return categories[category]
