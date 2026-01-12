"""
风险管理技能包

提供风险控制、告警管理、资金管理等相关功能。

包含的技能：
- RiskSkill: 完整的风险管理技能（包含所有功能）
- RiskValidationSkill: 风险验证技能（订单验证、仓位检查）
- RiskMonitorSkill: 风险监控技能（日亏损、回撤、VaR）
- RiskAlertSkill: 风险告警技能（告警创建、管理）
- RiskEmergencySkill: 紧急操作技能（紧急止损、恢复交易）

使用示例：

    # 使用完整的风险管理技能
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

    # 使用轻量级技能
    from app.skills.risk import RiskValidationSkill

    validation_skill = RiskValidationSkill()
    validation_tools = validation_skill.get_tools()

    # 直接使用工具函数
    from app.skills.risk import (
        validate_order,
        check_position_limits,
        get_risk_metrics,
        emergency_stop,
    )

    # 按类别获取工具
    from app.skills.risk import get_risk_tools_by_category

    monitor_tools = get_risk_tools_by_category("monitor")
"""

from typing import List

# 导入技能类
from app.skills.risk.skill import (
    RiskSkill,
    RiskValidationSkill,
    RiskMonitorSkill,
    RiskAlertSkill,
    RiskEmergencySkill,
    get_all_risk_tools,
    get_risk_tools_by_category,
)

# 导入验证工具函数
from app.skills.risk.validation import (
    validate_order,
    check_position_limits,
    check_leverage,
    VALIDATION_TOOLS,
)

# 导入监控工具函数
from app.skills.risk.monitor import (
    check_daily_loss,
    check_drawdown,
    get_risk_metrics,
    calculate_var,
    MONITOR_TOOLS,
)

# 导入告警工具函数
from app.skills.risk.alert import (
    create_risk_alert,
    get_active_alerts,
    acknowledge_alert,
    get_alert_summary,
    clear_old_alerts,
    ALERT_TOOLS,
)

# 导入紧急操作工具函数
from app.skills.risk.emergency import (
    emergency_stop,
    resume_trading,
    get_emergency_status,
    extend_emergency_stop,
    EMERGENCY_TOOLS,
)


__all__: List[str] = [
    # 技能类
    "RiskSkill",
    "RiskValidationSkill",
    "RiskMonitorSkill",
    "RiskAlertSkill",
    "RiskEmergencySkill",
    # 便捷函数
    "get_all_risk_tools",
    "get_risk_tools_by_category",
    # 验证工具
    "validate_order",
    "check_position_limits",
    "check_leverage",
    "VALIDATION_TOOLS",
    # 监控工具
    "check_daily_loss",
    "check_drawdown",
    "get_risk_metrics",
    "calculate_var",
    "MONITOR_TOOLS",
    # 告警工具
    "create_risk_alert",
    "get_active_alerts",
    "acknowledge_alert",
    "get_alert_summary",
    "clear_old_alerts",
    "ALERT_TOOLS",
    # 紧急操作工具
    "emergency_stop",
    "resume_trading",
    "get_emergency_status",
    "extend_emergency_stop",
    "EMERGENCY_TOOLS",
]
