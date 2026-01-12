"""
交易技能包

提供交易执行、订单管理、持仓管理等相关功能。

包含的技能：
- TradingSkill: 统一的交易技能类
- OrderSkill: 订单操作（下单、撤单、查询）
- PositionSkill: 持仓管理（查询、平仓、盈亏）
- ExecutionSkill: 高级执行算法（TWAP、冰山订单）

使用示例：

    # 方式一：通过 SkillRegistry 获取
    from app.skills import SkillRegistry

    trading = SkillRegistry.get("trading")
    tools = trading.get_tools()

    # 方式二：直接使用工具函数
    from app.skills.trading import (
        create_market_order,
        create_limit_order,
        execute_twap,
        get_positions,
    )

    # 创建市价单
    result = create_market_order("BTC/USDT", "buy", 0.1)

    # 执行 TWAP
    result = execute_twap("BTC/USDT", "buy", 10.0, duration_minutes=60)

    # 查询持仓
    positions = get_positions()
"""

from typing import List

# 导入技能类
from .skill import (
    TradingSkill,
    TradingSkillWithExchange,
    get_trading_skill,
    get_all_trading_tools,
)

# 导入订单操作工具
from .order import (
    create_market_order,
    create_limit_order,
    cancel_order,
    query_order,
    list_orders,
    ORDER_TOOLS,
)

# 导入高级执行工具
from .execution import (
    execute_twap,
    execute_iceberg,
    get_execution_progress,
    cancel_execution,
    list_executions,
    EXECUTION_TOOLS,
)

# 导入持仓管理工具
from .position import (
    get_positions,
    close_position,
    get_position_pnl,
    adjust_position,
    get_portfolio_summary,
    POSITION_TOOLS,
)

# 合并所有工具
ALL_TRADING_TOOLS = ORDER_TOOLS + EXECUTION_TOOLS + POSITION_TOOLS

__all__: List[str] = [
    # 技能类
    "TradingSkill",
    "TradingSkillWithExchange",
    "get_trading_skill",
    "get_all_trading_tools",
    # 订单操作
    "create_market_order",
    "create_limit_order",
    "cancel_order",
    "query_order",
    "list_orders",
    "ORDER_TOOLS",
    # 高级执行
    "execute_twap",
    "execute_iceberg",
    "get_execution_progress",
    "cancel_execution",
    "list_executions",
    "EXECUTION_TOOLS",
    # 持仓管理
    "get_positions",
    "close_position",
    "get_position_pnl",
    "adjust_position",
    "get_portfolio_summary",
    "POSITION_TOOLS",
    # 汇总
    "ALL_TRADING_TOOLS",
]

__version__ = "1.0.0"
