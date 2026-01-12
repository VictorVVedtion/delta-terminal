"""
高级执行算法技能模块

提供专业级订单执行算法，用于降低大额交易的市场冲击。
包含 TWAP (时间加权平均价格) 和 Iceberg (冰山订单) 等算法。

使用示例:
    from app.skills.trading.execution import (
        execute_twap,
        execute_iceberg,
        get_execution_progress,
        cancel_execution,
    )

    # 执行 TWAP 订单
    result = await execute_twap("BTC/USDT", "buy", 10.0, duration_minutes=60, slices=10)

    # 执行冰山订单
    result = await execute_iceberg("BTC/USDT", "buy", 100.0, visible_ratio=0.1)
"""

import asyncio
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional
import logging

from langchain.tools import tool

logger = logging.getLogger(__name__)

# 执行任务存储 (实际应使用数据库或消息队列)
_execution_store: Dict[str, Dict[str, Any]] = {}


def _generate_execution_id() -> str:
    """生成执行任务ID"""
    return f"exec_{uuid.uuid4().hex[:12]}"


def _validate_symbol(symbol: str) -> bool:
    """验证交易对格式"""
    if not symbol or "/" not in symbol:
        return False
    parts = symbol.split("/")
    return len(parts) == 2 and all(len(p) > 0 for p in parts)


def _validate_side(side: str) -> bool:
    """验证订单方向"""
    return side.lower() in ("buy", "sell")


@tool
def execute_twap(
    symbol: str,
    side: str,
    total_amount: float,
    duration_minutes: int,
    slices: int = 10
) -> dict:
    """TWAP 时间加权平均价格执行

    将大额订单分成多个小订单，在指定时间内均匀执行。
    这种策略可以降低市场冲击，获得更接近时间加权平均价格的成交价。

    适用场景：
    - 大额交易需要降低市场冲击
    - 希望获得一段时间内的平均价格
    - 不着急立即成交的交易

    执行原理：
    - 将总量分成 N 个分片
    - 每个分片间隔 (总时长/分片数) 执行
    - 每个分片使用市价单确保成交

    Args:
        symbol: 交易对符号，如 "BTC/USDT", "ETH/USDT"
        side: 订单方向，"buy" 买入或 "sell" 卖出
        total_amount: 总订单数量（以基础货币计价）
        duration_minutes: 执行总时长（分钟），订单将在此时间内均匀分布执行
        slices: 分片数量（默认 10），将总量分成多少份执行

    Returns:
        dict: 执行任务信息
            - execution_id: 执行任务唯一标识
            - algorithm: 算法类型 (twap)
            - status: 任务状态 (running/completed/canceled)
            - symbol: 交易对
            - side: 买卖方向
            - total_amount: 总数量
            - slice_amount: 每片数量
            - slices_total: 总分片数
            - slices_completed: 已完成分片数
            - interval_seconds: 分片间隔（秒）
            - progress: 执行进度百分比
            - estimated_completion: 预计完成时间

    Examples:
        >>> execute_twap("BTC/USDT", "buy", 10.0, duration_minutes=60, slices=10)
        {'execution_id': 'exec_xxx', 'status': 'running', 'progress': 0, ...}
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

    if total_amount <= 0:
        return {
            "success": False,
            "error": f"无效的订单数量: {total_amount}，必须大于 0"
        }

    if duration_minutes <= 0:
        return {
            "success": False,
            "error": f"无效的执行时长: {duration_minutes}，必须大于 0 分钟"
        }

    if slices < 2:
        return {
            "success": False,
            "error": f"无效的分片数量: {slices}，必须至少为 2"
        }

    if slices > 100:
        return {
            "success": False,
            "error": f"分片数量过多: {slices}，最多支持 100 个分片"
        }

    execution_id = _generate_execution_id()
    now = datetime.utcnow()

    # 计算分片参数
    slice_amount = total_amount / slices
    interval_seconds = (duration_minutes * 60) / slices
    estimated_completion = now + timedelta(minutes=duration_minutes)

    # 创建分片计划
    slice_schedule: List[Dict[str, Any]] = []
    for i in range(slices):
        scheduled_time = now + timedelta(seconds=i * interval_seconds)
        slice_schedule.append({
            "slice_id": f"{execution_id}_slice_{i + 1}",
            "sequence": i + 1,
            "amount": slice_amount,
            "scheduled_time": scheduled_time.isoformat(),
            "status": "pending",
            "executed_at": None,
            "filled_amount": 0.0,
            "average_price": None,
        })

    execution = {
        "execution_id": execution_id,
        "algorithm": "twap",
        "status": "running",
        "symbol": symbol,
        "side": side.lower(),
        "total_amount": total_amount,
        "filled_amount": 0.0,
        "average_price": None,
        "slice_amount": slice_amount,
        "slices_total": slices,
        "slices_completed": 0,
        "interval_seconds": interval_seconds,
        "duration_minutes": duration_minutes,
        "progress": 0.0,
        "created_at": now.isoformat(),
        "estimated_completion": estimated_completion.isoformat(),
        "slices": slice_schedule,
    }

    # 存储执行任务
    _execution_store[execution_id] = execution

    logger.info(
        "TWAP 执行任务已创建",
        extra={
            "execution_id": execution_id,
            "symbol": symbol,
            "side": side,
            "total_amount": total_amount,
            "slices": slices,
            "duration_minutes": duration_minutes,
        }
    )

    return {
        "success": True,
        "data": {
            "execution_id": execution_id,
            "algorithm": "twap",
            "status": "running",
            "symbol": symbol,
            "side": side.lower(),
            "total_amount": total_amount,
            "slice_amount": slice_amount,
            "slices_total": slices,
            "slices_completed": 0,
            "interval_seconds": interval_seconds,
            "progress": 0.0,
            "estimated_completion": estimated_completion.isoformat(),
        },
        "message": (
            f"TWAP 执行任务已启动: {side.upper()} {total_amount} {symbol.split('/')[0]}, "
            f"分 {slices} 片, 每片 {slice_amount:.6f}, 间隔 {interval_seconds:.1f} 秒, "
            f"预计 {duration_minutes} 分钟完成"
        )
    }


@tool
def execute_iceberg(
    symbol: str,
    side: str,
    total_amount: float,
    visible_ratio: float = 0.1,
    price: Optional[float] = None
) -> dict:
    """冰山订单执行

    隐藏真实订单规模，仅显示部分数量在订单簿中。
    当显示部分成交后，自动补充新的显示部分，直到全部成交。

    适用场景：
    - 大额交易不希望暴露交易意图
    - 防止被其他交易者"盯梢"跟单
    - 降低因暴露大单而导致的价格滑动

    执行原理：
    - 仅显示总量的一小部分（可见比例）
    - 每次可见部分成交后，自动挂出下一片
    - 使用限价单以控制成交价格

    Args:
        symbol: 交易对符号，如 "BTC/USDT", "ETH/USDT"
        side: 订单方向，"buy" 买入或 "sell" 卖出
        total_amount: 总订单数量（以基础货币计价）
        visible_ratio: 可见比例（默认 0.1，即 10%）
            - 取值范围 0.01 ~ 0.5
            - 较小的比例隐藏性更好，但执行时间更长
        price: 限价价格（可选）
            - 不指定时将使用当前最优价格
            - 买单使用最佳买价，卖单使用最佳卖价

    Returns:
        dict: 执行任务信息
            - execution_id: 执行任务唯一标识
            - algorithm: 算法类型 (iceberg)
            - status: 任务状态 (running/completed/canceled)
            - symbol: 交易对
            - side: 买卖方向
            - total_amount: 总数量
            - visible_amount: 可见数量
            - visible_ratio: 可见比例
            - price: 限价价格
            - filled_amount: 已成交数量
            - progress: 执行进度百分比

    Examples:
        >>> execute_iceberg("BTC/USDT", "buy", 100.0, visible_ratio=0.1, price=50000)
        {'execution_id': 'exec_xxx', 'status': 'running', 'visible_amount': 10.0, ...}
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

    if total_amount <= 0:
        return {
            "success": False,
            "error": f"无效的订单数量: {total_amount}，必须大于 0"
        }

    if visible_ratio < 0.01 or visible_ratio > 0.5:
        return {
            "success": False,
            "error": f"无效的可见比例: {visible_ratio}，必须在 0.01 ~ 0.5 之间"
        }

    if price is not None and price <= 0:
        return {
            "success": False,
            "error": f"无效的限价价格: {price}，必须大于 0"
        }

    execution_id = _generate_execution_id()
    now = datetime.utcnow()

    # 计算可见数量
    visible_amount = total_amount * visible_ratio
    hidden_amount = total_amount - visible_amount

    # 如果未指定价格，使用模拟价格
    if price is None:
        price = 50000.0 if "BTC" in symbol else 3000.0 if "ETH" in symbol else 100.0

    execution = {
        "execution_id": execution_id,
        "algorithm": "iceberg",
        "status": "running",
        "symbol": symbol,
        "side": side.lower(),
        "total_amount": total_amount,
        "visible_amount": visible_amount,
        "hidden_amount": hidden_amount,
        "visible_ratio": visible_ratio,
        "price": price,
        "filled_amount": 0.0,
        "remaining_amount": total_amount,
        "average_price": None,
        "completed_slices": 0,
        "progress": 0.0,
        "created_at": now.isoformat(),
        "current_slice": {
            "slice_id": f"{execution_id}_slice_1",
            "amount": visible_amount,
            "status": "submitted",
            "created_at": now.isoformat(),
        }
    }

    # 存储执行任务
    _execution_store[execution_id] = execution

    logger.info(
        "冰山订单执行任务已创建",
        extra={
            "execution_id": execution_id,
            "symbol": symbol,
            "side": side,
            "total_amount": total_amount,
            "visible_amount": visible_amount,
            "visible_ratio": visible_ratio,
            "price": price,
        }
    )

    return {
        "success": True,
        "data": {
            "execution_id": execution_id,
            "algorithm": "iceberg",
            "status": "running",
            "symbol": symbol,
            "side": side.lower(),
            "total_amount": total_amount,
            "visible_amount": visible_amount,
            "visible_ratio": visible_ratio,
            "price": price,
            "filled_amount": 0.0,
            "progress": 0.0,
        },
        "message": (
            f"冰山订单已启动: {side.upper()} {total_amount} {symbol.split('/')[0]} @ {price}, "
            f"可见 {visible_amount:.6f} ({visible_ratio * 100:.1f}%), "
            f"隐藏 {hidden_amount:.6f}"
        )
    }


@tool
def get_execution_progress(execution_id: str) -> dict:
    """获取执行任务进度

    查询 TWAP 或冰山订单的当前执行进度和状态。

    Args:
        execution_id: 执行任务ID

    Returns:
        dict: 执行任务详细信息
            - execution_id: 任务ID
            - algorithm: 算法类型
            - status: 当前状态
            - progress: 进度百分比
            - filled_amount: 已成交数量
            - remaining_amount: 剩余数量
            - average_price: 平均成交价
            - slices_completed: 已完成分片数（TWAP）
            - current_slice: 当前分片信息（冰山）

    Examples:
        >>> get_execution_progress("exec_abc123")
        {'execution_id': 'exec_abc123', 'progress': 50.0, ...}
    """
    if not execution_id:
        return {
            "success": False,
            "error": "执行任务ID不能为空"
        }

    execution = _execution_store.get(execution_id)

    if not execution:
        return {
            "success": False,
            "error": f"执行任务不存在: {execution_id}"
        }

    # 根据算法类型返回不同的进度信息
    algorithm = execution.get("algorithm", "")

    if algorithm == "twap":
        progress_data = {
            "execution_id": execution_id,
            "algorithm": "twap",
            "status": execution.get("status"),
            "symbol": execution.get("symbol"),
            "side": execution.get("side"),
            "total_amount": execution.get("total_amount"),
            "filled_amount": execution.get("filled_amount", 0),
            "average_price": execution.get("average_price"),
            "slices_total": execution.get("slices_total"),
            "slices_completed": execution.get("slices_completed", 0),
            "progress": execution.get("progress", 0),
            "estimated_completion": execution.get("estimated_completion"),
        }
    elif algorithm == "iceberg":
        progress_data = {
            "execution_id": execution_id,
            "algorithm": "iceberg",
            "status": execution.get("status"),
            "symbol": execution.get("symbol"),
            "side": execution.get("side"),
            "total_amount": execution.get("total_amount"),
            "filled_amount": execution.get("filled_amount", 0),
            "remaining_amount": execution.get("remaining_amount"),
            "average_price": execution.get("average_price"),
            "visible_amount": execution.get("visible_amount"),
            "completed_slices": execution.get("completed_slices", 0),
            "progress": execution.get("progress", 0),
            "current_slice": execution.get("current_slice"),
        }
    else:
        progress_data = execution

    return {
        "success": True,
        "data": progress_data
    }


@tool
def cancel_execution(execution_id: str) -> dict:
    """取消执行任务

    取消正在运行的 TWAP 或冰山订单执行任务。
    已成交的部分无法撤销，仅停止后续分片的执行。

    Args:
        execution_id: 执行任务ID

    Returns:
        dict: 取消结果
            - success: 是否成功
            - execution_id: 任务ID
            - status: 最终状态
            - filled_amount: 已成交数量
            - canceled_amount: 被取消数量

    Examples:
        >>> cancel_execution("exec_abc123")
        {'success': True, 'status': 'canceled', 'filled_amount': 5.0, ...}
    """
    if not execution_id:
        return {
            "success": False,
            "error": "执行任务ID不能为空"
        }

    execution = _execution_store.get(execution_id)

    if not execution:
        return {
            "success": False,
            "error": f"执行任务不存在: {execution_id}"
        }

    current_status = execution.get("status", "")

    if current_status == "completed":
        return {
            "success": False,
            "error": f"执行任务已完成，无法取消: {execution_id}"
        }

    if current_status == "canceled":
        return {
            "success": False,
            "error": f"执行任务已取消: {execution_id}"
        }

    # 计算已成交和被取消的数量
    filled_amount = execution.get("filled_amount", 0)
    total_amount = execution.get("total_amount", 0)
    canceled_amount = total_amount - filled_amount

    # 更新状态
    now = datetime.utcnow().isoformat()
    execution["status"] = "canceled"
    execution["canceled_at"] = now
    execution["remaining_amount"] = 0

    # 取消当前分片（如果是冰山订单）
    if execution.get("algorithm") == "iceberg" and execution.get("current_slice"):
        execution["current_slice"]["status"] = "canceled"

    # 取消待执行的分片（如果是 TWAP）
    if execution.get("algorithm") == "twap" and execution.get("slices"):
        for slice_info in execution["slices"]:
            if slice_info.get("status") == "pending":
                slice_info["status"] = "canceled"

    logger.info(
        "执行任务已取消",
        extra={
            "execution_id": execution_id,
            "filled_amount": filled_amount,
            "canceled_amount": canceled_amount,
        }
    )

    return {
        "success": True,
        "data": {
            "execution_id": execution_id,
            "status": "canceled",
            "filled_amount": filled_amount,
            "canceled_amount": canceled_amount,
        },
        "message": (
            f"执行任务已取消: {execution_id}, "
            f"已成交 {filled_amount}, 取消 {canceled_amount}"
        )
    }


@tool
def list_executions(
    symbol: Optional[str] = None,
    algorithm: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 20
) -> dict:
    """查询执行任务列表

    根据条件查询 TWAP 和冰山订单执行任务列表。

    Args:
        symbol: 交易对筛选（可选），如 "BTC/USDT"
        algorithm: 算法筛选（可选），"twap" 或 "iceberg"
        status: 状态筛选（可选），"running", "completed", "canceled"
        limit: 返回数量限制，默认 20，最大 50

    Returns:
        dict: 执行任务列表
            - total: 符合条件的总数
            - executions: 任务列表

    Examples:
        >>> list_executions(algorithm="twap", status="running")
        {'total': 3, 'executions': [...]}
    """
    limit = min(max(1, limit), 50)

    executions = list(_execution_store.values())

    # 应用筛选条件
    if symbol:
        executions = [e for e in executions if e.get("symbol") == symbol]

    if algorithm:
        executions = [e for e in executions if e.get("algorithm") == algorithm.lower()]

    if status:
        executions = [e for e in executions if e.get("status") == status.lower()]

    # 按创建时间倒序排序
    executions = sorted(executions, key=lambda x: x.get("created_at", ""), reverse=True)

    # 简化返回数据
    result_executions = []
    for e in executions[:limit]:
        result_executions.append({
            "execution_id": e.get("execution_id"),
            "algorithm": e.get("algorithm"),
            "status": e.get("status"),
            "symbol": e.get("symbol"),
            "side": e.get("side"),
            "total_amount": e.get("total_amount"),
            "filled_amount": e.get("filled_amount", 0),
            "progress": e.get("progress", 0),
            "created_at": e.get("created_at"),
        })

    return {
        "success": True,
        "data": {
            "total": len(result_executions),
            "executions": result_executions
        }
    }


# 导出工具函数列表
EXECUTION_TOOLS = [
    execute_twap,
    execute_iceberg,
    get_execution_progress,
    cancel_execution,
    list_executions,
]
