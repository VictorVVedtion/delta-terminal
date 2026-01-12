"""
持仓管理技能模块

提供持仓查询、平仓操作、盈亏计算等持仓管理功能。

使用示例:
    from app.skills.trading.position import (
        get_positions,
        close_position,
        get_position_pnl,
    )

    # 获取所有持仓
    positions = get_positions()

    # 获取特定交易对持仓
    btc_position = get_positions(symbol="BTC/USDT")

    # 平仓
    result = close_position("BTC/USDT", amount=0.5)
"""

import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
import logging

from langchain.tools import tool

logger = logging.getLogger(__name__)

# 模拟持仓存储 (实际应使用数据库)
_position_store: Dict[str, Dict[str, Any]] = {}

# 初始化一些示例持仓数据
def _init_sample_positions():
    """初始化示例持仓数据用于演示"""
    if not _position_store:
        sample_positions = [
            {
                "position_id": "pos_btc001",
                "symbol": "BTC/USDT",
                "side": "long",
                "quantity": 0.5,
                "entry_price": 45000.0,
                "current_price": 50000.0,
                "unrealized_pnl": 2500.0,
                "realized_pnl": 0.0,
                "margin": 22500.0,
                "leverage": 1.0,
                "liquidation_price": None,
                "created_at": "2025-01-10T10:00:00",
                "updated_at": "2025-01-11T08:00:00",
            },
            {
                "position_id": "pos_eth001",
                "symbol": "ETH/USDT",
                "side": "long",
                "quantity": 5.0,
                "entry_price": 2800.0,
                "current_price": 3000.0,
                "unrealized_pnl": 1000.0,
                "realized_pnl": 200.0,
                "margin": 14000.0,
                "leverage": 1.0,
                "liquidation_price": None,
                "created_at": "2025-01-08T14:30:00",
                "updated_at": "2025-01-11T08:00:00",
            },
        ]
        for pos in sample_positions:
            _position_store[pos["position_id"]] = pos

_init_sample_positions()


def _generate_position_id() -> str:
    """生成持仓ID"""
    return f"pos_{uuid.uuid4().hex[:8]}"


def _get_position_key(symbol: str) -> Optional[str]:
    """根据交易对查找持仓ID"""
    for pos_id, pos in _position_store.items():
        if pos.get("symbol") == symbol:
            return pos_id
    return None


@tool
def get_positions(symbol: Optional[str] = None) -> dict:
    """获取当前持仓

    查询当前账户的持仓信息。可以查询所有持仓或指定交易对的持仓。

    Args:
        symbol: 交易对符号（可选），如 "BTC/USDT"
            - 不指定时返回所有持仓
            - 指定时仅返回该交易对的持仓

    Returns:
        dict: 持仓列表
            - total: 持仓总数
            - total_unrealized_pnl: 总未实现盈亏
            - total_realized_pnl: 总已实现盈亏
            - positions: 持仓详情列表
                - position_id: 持仓ID
                - symbol: 交易对
                - side: 持仓方向 (long/short)
                - quantity: 持仓数量
                - entry_price: 入场均价
                - current_price: 当前价格
                - unrealized_pnl: 未实现盈亏
                - realized_pnl: 已实现盈亏
                - pnl_percentage: 盈亏百分比
                - margin: 保证金（合约）
                - leverage: 杠杆倍数（合约）

    Examples:
        >>> get_positions()
        {'total': 2, 'positions': [...]}

        >>> get_positions(symbol="BTC/USDT")
        {'total': 1, 'positions': [{'symbol': 'BTC/USDT', ...}]}
    """
    positions = list(_position_store.values())

    # 按交易对筛选
    if symbol:
        positions = [p for p in positions if p.get("symbol") == symbol]

    # 计算盈亏百分比
    result_positions = []
    total_unrealized_pnl = 0.0
    total_realized_pnl = 0.0

    for pos in positions:
        entry_price = pos.get("entry_price", 0)
        current_price = pos.get("current_price", 0)
        quantity = pos.get("quantity", 0)
        side = pos.get("side", "long")
        unrealized_pnl = pos.get("unrealized_pnl", 0)
        realized_pnl = pos.get("realized_pnl", 0)

        # 计算盈亏百分比
        if entry_price > 0:
            price_change_pct = ((current_price - entry_price) / entry_price) * 100
            if side == "short":
                price_change_pct = -price_change_pct
        else:
            price_change_pct = 0.0

        # 计算持仓价值
        position_value = quantity * current_price

        total_unrealized_pnl += unrealized_pnl
        total_realized_pnl += realized_pnl

        result_positions.append({
            "position_id": pos.get("position_id"),
            "symbol": pos.get("symbol"),
            "side": side,
            "quantity": quantity,
            "entry_price": entry_price,
            "current_price": current_price,
            "position_value": position_value,
            "unrealized_pnl": unrealized_pnl,
            "realized_pnl": realized_pnl,
            "pnl_percentage": round(price_change_pct, 2),
            "margin": pos.get("margin"),
            "leverage": pos.get("leverage", 1.0),
            "liquidation_price": pos.get("liquidation_price"),
            "created_at": pos.get("created_at"),
            "updated_at": pos.get("updated_at"),
        })

    return {
        "success": True,
        "data": {
            "total": len(result_positions),
            "total_unrealized_pnl": round(total_unrealized_pnl, 2),
            "total_realized_pnl": round(total_realized_pnl, 2),
            "positions": result_positions
        }
    }


@tool
def close_position(
    symbol: str,
    amount: Optional[float] = None,
    order_type: str = "market"
) -> dict:
    """平仓

    关闭指定交易对的持仓。可以全部平仓或部分平仓。

    Args:
        symbol: 交易对符号，如 "BTC/USDT"
        amount: 平仓数量（可选）
            - 不指定或为 None: 全部平仓
            - 指定数量: 部分平仓
        order_type: 平仓订单类型，默认 "market" 市价单
            - "market": 市价单，立即成交
            - "limit": 限价单（需要额外指定价格）

    Returns:
        dict: 平仓结果
            - success: 是否成功
            - closed_amount: 平仓数量
            - close_price: 平仓价格
            - realized_pnl: 本次平仓实现的盈亏
            - remaining_quantity: 剩余持仓数量
            - order_id: 平仓订单ID

    Examples:
        >>> close_position("BTC/USDT")  # 全部平仓
        {'success': True, 'closed_amount': 0.5, 'realized_pnl': 2500.0, ...}

        >>> close_position("BTC/USDT", amount=0.2)  # 部分平仓
        {'success': True, 'closed_amount': 0.2, 'remaining_quantity': 0.3, ...}
    """
    if not symbol:
        return {
            "success": False,
            "error": "交易对不能为空"
        }

    # 查找持仓
    position_id = _get_position_key(symbol)
    if not position_id:
        return {
            "success": False,
            "error": f"未找到 {symbol} 的持仓"
        }

    position = _position_store.get(position_id)
    if not position:
        return {
            "success": False,
            "error": f"持仓数据异常: {position_id}"
        }

    current_quantity = position.get("quantity", 0)
    if current_quantity <= 0:
        return {
            "success": False,
            "error": f"{symbol} 持仓数量为 0"
        }

    # 确定平仓数量
    close_amount = amount if amount is not None else current_quantity

    if close_amount <= 0:
        return {
            "success": False,
            "error": f"无效的平仓数量: {close_amount}"
        }

    if close_amount > current_quantity:
        return {
            "success": False,
            "error": f"平仓数量 {close_amount} 超过持仓数量 {current_quantity}"
        }

    # 获取价格信息
    entry_price = position.get("entry_price", 0)
    current_price = position.get("current_price", 0)
    side = position.get("side", "long")

    # 计算实现盈亏
    if side == "long":
        realized_pnl = (current_price - entry_price) * close_amount
    else:
        realized_pnl = (entry_price - current_price) * close_amount

    # 更新持仓
    remaining_quantity = current_quantity - close_amount
    now = datetime.utcnow().isoformat()
    order_id = f"ord_{uuid.uuid4().hex[:12]}"

    if remaining_quantity <= 0:
        # 全部平仓，删除持仓记录
        del _position_store[position_id]
        remaining_quantity = 0
    else:
        # 部分平仓，更新持仓记录
        position["quantity"] = remaining_quantity
        position["realized_pnl"] = position.get("realized_pnl", 0) + realized_pnl
        position["updated_at"] = now

    logger.info(
        "持仓已平仓",
        extra={
            "symbol": symbol,
            "close_amount": close_amount,
            "remaining_quantity": remaining_quantity,
            "realized_pnl": realized_pnl,
        }
    )

    close_type = "全部平仓" if remaining_quantity == 0 else "部分平仓"

    return {
        "success": True,
        "data": {
            "symbol": symbol,
            "side": side,
            "closed_amount": close_amount,
            "close_price": current_price,
            "entry_price": entry_price,
            "realized_pnl": round(realized_pnl, 2),
            "remaining_quantity": remaining_quantity,
            "order_id": order_id,
            "order_type": order_type,
        },
        "message": f"{close_type}: {symbol} {close_amount} @ {current_price}, 实现盈亏: {realized_pnl:+.2f} USDT"
    }


@tool
def get_position_pnl(symbol: str) -> dict:
    """获取持仓盈亏

    查询指定交易对持仓的详细盈亏信息，包括未实现盈亏和已实现盈亏。

    Args:
        symbol: 交易对符号，如 "BTC/USDT"

    Returns:
        dict: 盈亏详情
            - symbol: 交易对
            - side: 持仓方向
            - quantity: 持仓数量
            - entry_price: 入场均价
            - current_price: 当前价格
            - price_change: 价格变动
            - price_change_percentage: 价格变动百分比
            - unrealized_pnl: 未实现盈亏
            - realized_pnl: 已实现盈亏
            - total_pnl: 总盈亏
            - position_value: 当前持仓价值

    Examples:
        >>> get_position_pnl("BTC/USDT")
        {'symbol': 'BTC/USDT', 'unrealized_pnl': 2500.0, 'pnl_percentage': 11.11, ...}
    """
    if not symbol:
        return {
            "success": False,
            "error": "交易对不能为空"
        }

    # 查找持仓
    position_id = _get_position_key(symbol)
    if not position_id:
        return {
            "success": False,
            "error": f"未找到 {symbol} 的持仓"
        }

    position = _position_store.get(position_id)
    if not position:
        return {
            "success": False,
            "error": f"持仓数据异常: {position_id}"
        }

    entry_price = position.get("entry_price", 0)
    current_price = position.get("current_price", 0)
    quantity = position.get("quantity", 0)
    side = position.get("side", "long")
    unrealized_pnl = position.get("unrealized_pnl", 0)
    realized_pnl = position.get("realized_pnl", 0)

    # 计算价格变动
    price_change = current_price - entry_price

    # 计算价格变动百分比
    if entry_price > 0:
        price_change_pct = (price_change / entry_price) * 100
        if side == "short":
            price_change_pct = -price_change_pct
    else:
        price_change_pct = 0.0

    # 计算持仓价值
    position_value = quantity * current_price

    # 总盈亏
    total_pnl = unrealized_pnl + realized_pnl

    # 盈亏状态描述
    if unrealized_pnl > 0:
        pnl_status = "盈利"
    elif unrealized_pnl < 0:
        pnl_status = "亏损"
    else:
        pnl_status = "持平"

    return {
        "success": True,
        "data": {
            "symbol": symbol,
            "side": side,
            "quantity": quantity,
            "entry_price": entry_price,
            "current_price": current_price,
            "price_change": round(price_change, 2),
            "price_change_percentage": round(price_change_pct, 2),
            "unrealized_pnl": round(unrealized_pnl, 2),
            "realized_pnl": round(realized_pnl, 2),
            "total_pnl": round(total_pnl, 2),
            "position_value": round(position_value, 2),
            "pnl_status": pnl_status,
        },
        "message": f"{symbol} {pnl_status}: 未实现 {unrealized_pnl:+.2f} USDT ({price_change_pct:+.2f}%), 已实现 {realized_pnl:+.2f} USDT"
    }


@tool
def adjust_position(
    symbol: str,
    target_quantity: Optional[float] = None,
    target_value: Optional[float] = None
) -> dict:
    """调整持仓

    调整指定交易对的持仓到目标数量或目标价值。
    会自动计算需要买入或卖出的数量。

    Args:
        symbol: 交易对符号，如 "BTC/USDT"
        target_quantity: 目标持仓数量（与 target_value 二选一）
        target_value: 目标持仓价值，以计价货币计（与 target_quantity 二选一）

    Returns:
        dict: 调整结果
            - action: 操作类型 (buy/sell/none)
            - trade_amount: 交易数量
            - current_quantity: 调整前数量
            - target_quantity: 目标数量
            - new_quantity: 调整后数量

    Examples:
        >>> adjust_position("BTC/USDT", target_quantity=1.0)
        {'action': 'buy', 'trade_amount': 0.5, 'new_quantity': 1.0, ...}
    """
    if not symbol:
        return {
            "success": False,
            "error": "交易对不能为空"
        }

    if target_quantity is None and target_value is None:
        return {
            "success": False,
            "error": "必须指定 target_quantity 或 target_value"
        }

    if target_quantity is not None and target_value is not None:
        return {
            "success": False,
            "error": "target_quantity 和 target_value 只能指定其一"
        }

    # 获取当前持仓
    position_id = _get_position_key(symbol)
    current_quantity = 0.0
    current_price = 50000.0  # 模拟价格

    if position_id:
        position = _position_store.get(position_id)
        if position:
            current_quantity = position.get("quantity", 0)
            current_price = position.get("current_price", current_price)

    # 计算目标数量
    if target_value is not None:
        if target_value < 0:
            return {
                "success": False,
                "error": f"目标价值不能为负: {target_value}"
            }
        target_qty = target_value / current_price
    else:
        if target_quantity < 0:
            return {
                "success": False,
                "error": f"目标数量不能为负: {target_quantity}"
            }
        target_qty = target_quantity

    # 计算需要的交易
    diff = target_qty - current_quantity

    if abs(diff) < 0.0001:  # 忽略微小差异
        return {
            "success": True,
            "data": {
                "action": "none",
                "trade_amount": 0,
                "current_quantity": current_quantity,
                "target_quantity": target_qty,
                "new_quantity": current_quantity,
            },
            "message": f"{symbol} 持仓无需调整，当前数量 {current_quantity}"
        }

    action = "buy" if diff > 0 else "sell"
    trade_amount = abs(diff)

    # 模拟执行调整（实际应调用订单接口）
    new_quantity = target_qty
    now = datetime.utcnow().isoformat()

    if position_id and _position_store.get(position_id):
        _position_store[position_id]["quantity"] = new_quantity
        _position_store[position_id]["updated_at"] = now
    else:
        # 创建新持仓
        new_pos_id = _generate_position_id()
        _position_store[new_pos_id] = {
            "position_id": new_pos_id,
            "symbol": symbol,
            "side": "long",
            "quantity": new_quantity,
            "entry_price": current_price,
            "current_price": current_price,
            "unrealized_pnl": 0.0,
            "realized_pnl": 0.0,
            "margin": new_quantity * current_price,
            "leverage": 1.0,
            "created_at": now,
            "updated_at": now,
        }

    logger.info(
        "持仓已调整",
        extra={
            "symbol": symbol,
            "action": action,
            "trade_amount": trade_amount,
            "new_quantity": new_quantity,
        }
    )

    action_desc = "买入" if action == "buy" else "卖出"

    return {
        "success": True,
        "data": {
            "action": action,
            "trade_amount": round(trade_amount, 6),
            "current_quantity": current_quantity,
            "target_quantity": round(target_qty, 6),
            "new_quantity": round(new_quantity, 6),
            "price": current_price,
        },
        "message": f"持仓调整: {action_desc} {trade_amount:.6f} {symbol.split('/')[0]}, 新持仓 {new_quantity:.6f}"
    }


@tool
def get_portfolio_summary() -> dict:
    """获取投资组合摘要

    获取当前账户所有持仓的汇总信息，包括总价值、总盈亏等。

    Returns:
        dict: 投资组合摘要
            - total_positions: 持仓数量
            - total_value: 总持仓价值
            - total_unrealized_pnl: 总未实现盈亏
            - total_realized_pnl: 总已实现盈亏
            - total_pnl: 总盈亏
            - pnl_percentage: 总盈亏百分比
            - top_gainers: 盈利最多的持仓
            - top_losers: 亏损最多的持仓

    Examples:
        >>> get_portfolio_summary()
        {'total_value': 50000, 'total_pnl': 3500, ...}
    """
    positions = list(_position_store.values())

    if not positions:
        return {
            "success": True,
            "data": {
                "total_positions": 0,
                "total_value": 0.0,
                "total_unrealized_pnl": 0.0,
                "total_realized_pnl": 0.0,
                "total_pnl": 0.0,
                "pnl_percentage": 0.0,
                "top_gainers": [],
                "top_losers": [],
            },
            "message": "当前无持仓"
        }

    total_value = 0.0
    total_cost = 0.0
    total_unrealized_pnl = 0.0
    total_realized_pnl = 0.0

    position_pnl_list = []

    for pos in positions:
        quantity = pos.get("quantity", 0)
        entry_price = pos.get("entry_price", 0)
        current_price = pos.get("current_price", 0)
        unrealized_pnl = pos.get("unrealized_pnl", 0)
        realized_pnl = pos.get("realized_pnl", 0)

        position_value = quantity * current_price
        position_cost = quantity * entry_price

        total_value += position_value
        total_cost += position_cost
        total_unrealized_pnl += unrealized_pnl
        total_realized_pnl += realized_pnl

        # 计算盈亏百分比
        if entry_price > 0:
            pnl_pct = ((current_price - entry_price) / entry_price) * 100
        else:
            pnl_pct = 0.0

        position_pnl_list.append({
            "symbol": pos.get("symbol"),
            "unrealized_pnl": unrealized_pnl,
            "pnl_percentage": round(pnl_pct, 2),
        })

    total_pnl = total_unrealized_pnl + total_realized_pnl

    # 计算总盈亏百分比
    if total_cost > 0:
        pnl_percentage = (total_unrealized_pnl / total_cost) * 100
    else:
        pnl_percentage = 0.0

    # 排序获取 top gainers 和 losers
    sorted_by_pnl = sorted(position_pnl_list, key=lambda x: x["unrealized_pnl"], reverse=True)
    top_gainers = [p for p in sorted_by_pnl if p["unrealized_pnl"] > 0][:3]
    top_losers = [p for p in sorted_by_pnl if p["unrealized_pnl"] < 0][-3:][::-1]

    return {
        "success": True,
        "data": {
            "total_positions": len(positions),
            "total_value": round(total_value, 2),
            "total_cost": round(total_cost, 2),
            "total_unrealized_pnl": round(total_unrealized_pnl, 2),
            "total_realized_pnl": round(total_realized_pnl, 2),
            "total_pnl": round(total_pnl, 2),
            "pnl_percentage": round(pnl_percentage, 2),
            "top_gainers": top_gainers,
            "top_losers": top_losers,
        },
        "message": f"持仓 {len(positions)} 个, 总价值 {total_value:.2f} USDT, 总盈亏 {total_pnl:+.2f} USDT ({pnl_percentage:+.2f}%)"
    }


# 导出工具函数列表
POSITION_TOOLS = [
    get_positions,
    close_position,
    get_position_pnl,
    adjust_position,
    get_portfolio_summary,
]
