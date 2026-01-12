"""
订单操作技能模块

提供订单的创建、取消、查询等核心交易操作。
支持市价单、限价单等基础订单类型。

使用示例:
    from app.skills.trading.order import (
        create_market_order,
        create_limit_order,
        cancel_order,
        query_order,
    )

    # 创建市价单
    result = await create_market_order("BTC/USDT", "buy", 0.1)

    # 创建限价单
    result = await create_limit_order("BTC/USDT", "buy", 0.1, 50000)
"""

import asyncio
import uuid
from datetime import datetime
from typing import Any, Dict, Optional, Literal
import logging

from langchain.tools import tool

logger = logging.getLogger(__name__)

# 模拟订单存储 (实际应使用数据库或消息队列)
_order_store: Dict[str, Dict[str, Any]] = {}


def _generate_order_id() -> str:
    """生成订单ID"""
    return f"ord_{uuid.uuid4().hex[:12]}"


def _validate_symbol(symbol: str) -> bool:
    """验证交易对格式"""
    if not symbol or "/" not in symbol:
        return False
    parts = symbol.split("/")
    return len(parts) == 2 and all(len(p) > 0 for p in parts)


def _validate_side(side: str) -> bool:
    """验证订单方向"""
    return side.lower() in ("buy", "sell")


def _validate_amount(amount: float) -> bool:
    """验证订单数量"""
    return amount > 0


@tool
def create_market_order(
    symbol: str,
    side: str,
    amount: float,
    reduce_only: bool = False
) -> dict:
    """创建市价单

    立即按当前市场价格执行的订单。市价单保证成交，但不保证价格。
    适用于需要快速建仓或平仓的场景。

    Args:
        symbol: 交易对符号，如 "BTC/USDT", "ETH/USDT"
        side: 订单方向，"buy" 买入或 "sell" 卖出
        amount: 订单数量（以基础货币计价）
        reduce_only: 是否仅减少持仓（默认 False）

    Returns:
        dict: 订单信息，包含订单ID、状态、价格等
            - order_id: 订单唯一标识
            - symbol: 交易对
            - side: 买卖方向
            - order_type: 订单类型 (market)
            - status: 订单状态
            - amount: 订单数量
            - filled_amount: 已成交数量
            - average_price: 成交均价
            - created_at: 创建时间

    Raises:
        ValueError: 参数验证失败时抛出

    Examples:
        >>> create_market_order("BTC/USDT", "buy", 0.1)
        {'order_id': 'ord_xxx', 'status': 'filled', ...}
    """
    # 参数验证
    if not _validate_symbol(symbol):
        return {
            "success": False,
            "error": f"无效的交易对格式: {symbol}，正确格式如: BTC/USDT"
        }

    if not _validate_side(side):
        return {
            "success": False,
            "error": f"无效的订单方向: {side}，必须是 'buy' 或 'sell'"
        }

    if not _validate_amount(amount):
        return {
            "success": False,
            "error": f"无效的订单数量: {amount}，必须大于 0"
        }

    order_id = _generate_order_id()
    now = datetime.utcnow().isoformat()

    # 模拟市价成交（实际应调用交易所API）
    # 这里使用模拟价格，实际应从市场数据获取
    simulated_price = 50000.0 if "BTC" in symbol else 3000.0 if "ETH" in symbol else 100.0

    order = {
        "order_id": order_id,
        "symbol": symbol,
        "side": side.lower(),
        "order_type": "market",
        "status": "filled",  # 市价单立即成交
        "amount": amount,
        "filled_amount": amount,
        "average_price": simulated_price,
        "reduce_only": reduce_only,
        "created_at": now,
        "filled_at": now,
    }

    # 存储订单
    _order_store[order_id] = order

    logger.info(
        "市价单创建成功",
        extra={
            "order_id": order_id,
            "symbol": symbol,
            "side": side,
            "amount": amount,
        }
    )

    return {
        "success": True,
        "data": order,
        "message": f"市价单已成交: {side.upper()} {amount} {symbol.split('/')[0]} @ {simulated_price}"
    }


@tool
def create_limit_order(
    symbol: str,
    side: str,
    amount: float,
    price: float,
    time_in_force: str = "GTC"
) -> dict:
    """创建限价单

    以指定价格挂单等待成交。限价单可能不会立即成交，但保证成交价格不差于指定价格。
    买单会在价格低于或等于指定价格时成交，卖单会在价格高于或等于指定价格时成交。

    Args:
        symbol: 交易对符号，如 "BTC/USDT", "ETH/USDT"
        side: 订单方向，"buy" 买入或 "sell" 卖出
        amount: 订单数量（以基础货币计价）
        price: 限价价格（以计价货币计价）
        time_in_force: 订单有效期策略
            - "GTC" (Good Till Cancel): 持续有效直到取消（默认）
            - "IOC" (Immediate or Cancel): 立即成交或取消
            - "FOK" (Fill or Kill): 全部成交或全部取消

    Returns:
        dict: 订单信息，包含订单ID、状态、价格等
            - order_id: 订单唯一标识
            - symbol: 交易对
            - side: 买卖方向
            - order_type: 订单类型 (limit)
            - status: 订单状态 (submitted/filled)
            - amount: 订单数量
            - price: 限价价格
            - filled_amount: 已成交数量
            - time_in_force: 有效期策略
            - created_at: 创建时间

    Raises:
        ValueError: 参数验证失败时抛出

    Examples:
        >>> create_limit_order("BTC/USDT", "buy", 0.1, 45000)
        {'order_id': 'ord_xxx', 'status': 'submitted', ...}
    """
    # 参数验证
    if not _validate_symbol(symbol):
        return {
            "success": False,
            "error": f"无效的交易对格式: {symbol}，正确格式如: BTC/USDT"
        }

    if not _validate_side(side):
        return {
            "success": False,
            "error": f"无效的订单方向: {side}，必须是 'buy' 或 'sell'"
        }

    if not _validate_amount(amount):
        return {
            "success": False,
            "error": f"无效的订单数量: {amount}，必须大于 0"
        }

    if price <= 0:
        return {
            "success": False,
            "error": f"无效的限价价格: {price}，必须大于 0"
        }

    valid_tif = ["GTC", "IOC", "FOK"]
    if time_in_force.upper() not in valid_tif:
        return {
            "success": False,
            "error": f"无效的有效期策略: {time_in_force}，必须是 {valid_tif} 之一"
        }

    order_id = _generate_order_id()
    now = datetime.utcnow().isoformat()

    order = {
        "order_id": order_id,
        "symbol": symbol,
        "side": side.lower(),
        "order_type": "limit",
        "status": "submitted",
        "amount": amount,
        "price": price,
        "filled_amount": 0.0,
        "average_price": None,
        "time_in_force": time_in_force.upper(),
        "created_at": now,
        "updated_at": now,
    }

    # 存储订单
    _order_store[order_id] = order

    logger.info(
        "限价单创建成功",
        extra={
            "order_id": order_id,
            "symbol": symbol,
            "side": side,
            "amount": amount,
            "price": price,
        }
    )

    return {
        "success": True,
        "data": order,
        "message": f"限价单已提交: {side.upper()} {amount} {symbol.split('/')[0]} @ {price}"
    }


@tool
def cancel_order(order_id: str) -> dict:
    """取消订单

    取消一个尚未完全成交的订单。已完全成交或已取消的订单无法再次取消。

    Args:
        order_id: 订单ID，创建订单时返回的唯一标识

    Returns:
        dict: 取消结果
            - success: 是否成功
            - order_id: 订单ID
            - status: 订单最终状态
            - filled_amount: 取消前已成交数量
            - message: 操作说明

    Raises:
        KeyError: 订单不存在时抛出

    Examples:
        >>> cancel_order("ord_abc123")
        {'success': True, 'status': 'canceled', ...}
    """
    if not order_id:
        return {
            "success": False,
            "error": "订单ID不能为空"
        }

    order = _order_store.get(order_id)

    if not order:
        return {
            "success": False,
            "error": f"订单不存在: {order_id}"
        }

    current_status = order.get("status", "")

    # 检查订单状态
    if current_status == "filled":
        return {
            "success": False,
            "error": f"订单已完全成交，无法取消: {order_id}"
        }

    if current_status == "canceled":
        return {
            "success": False,
            "error": f"订单已取消: {order_id}"
        }

    # 更新订单状态
    now = datetime.utcnow().isoformat()
    order["status"] = "canceled"
    order["updated_at"] = now
    order["canceled_at"] = now

    logger.info(
        "订单已取消",
        extra={
            "order_id": order_id,
            "filled_amount": order.get("filled_amount", 0),
        }
    )

    return {
        "success": True,
        "data": {
            "order_id": order_id,
            "status": "canceled",
            "filled_amount": order.get("filled_amount", 0),
        },
        "message": f"订单已取消: {order_id}"
    }


@tool
def query_order(order_id: str) -> dict:
    """查询订单状态

    查询指定订单的详细信息和当前状态。

    Args:
        order_id: 订单ID，创建订单时返回的唯一标识

    Returns:
        dict: 订单详细信息
            - order_id: 订单ID
            - symbol: 交易对
            - side: 买卖方向
            - order_type: 订单类型
            - status: 当前状态 (submitted/partial/filled/canceled)
            - amount: 订单数量
            - price: 限价价格（限价单）
            - filled_amount: 已成交数量
            - average_price: 成交均价
            - created_at: 创建时间
            - updated_at: 更新时间

    Raises:
        KeyError: 订单不存在时抛出

    Examples:
        >>> query_order("ord_abc123")
        {'order_id': 'ord_abc123', 'status': 'filled', ...}
    """
    if not order_id:
        return {
            "success": False,
            "error": "订单ID不能为空"
        }

    order = _order_store.get(order_id)

    if not order:
        return {
            "success": False,
            "error": f"订单不存在: {order_id}"
        }

    return {
        "success": True,
        "data": order
    }


@tool
def list_orders(
    symbol: Optional[str] = None,
    status: Optional[str] = None,
    side: Optional[str] = None,
    limit: int = 50
) -> dict:
    """查询订单列表

    根据条件查询订单列表，支持按交易对、状态、方向筛选。

    Args:
        symbol: 交易对筛选（可选），如 "BTC/USDT"
        status: 状态筛选（可选），如 "submitted", "filled", "canceled"
        side: 方向筛选（可选），"buy" 或 "sell"
        limit: 返回数量限制，默认 50，最大 100

    Returns:
        dict: 订单列表
            - total: 符合条件的总数
            - orders: 订单列表

    Examples:
        >>> list_orders(symbol="BTC/USDT", status="filled")
        {'total': 5, 'orders': [...]}
    """
    limit = min(max(1, limit), 100)

    orders = list(_order_store.values())

    # 应用筛选条件
    if symbol:
        orders = [o for o in orders if o.get("symbol") == symbol]

    if status:
        orders = [o for o in orders if o.get("status") == status.lower()]

    if side:
        orders = [o for o in orders if o.get("side") == side.lower()]

    # 按创建时间倒序排序
    orders = sorted(orders, key=lambda x: x.get("created_at", ""), reverse=True)

    # 应用数量限制
    orders = orders[:limit]

    return {
        "success": True,
        "data": {
            "total": len(orders),
            "orders": orders
        }
    }


# 导出工具函数列表
ORDER_TOOLS = [
    create_market_order,
    create_limit_order,
    cancel_order,
    query_order,
    list_orders,
]
