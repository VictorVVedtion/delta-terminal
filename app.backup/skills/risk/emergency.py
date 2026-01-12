"""
紧急操作技能

提供紧急止损、恢复交易等紧急风控操作功能。
"""
from typing import Any, Dict, List, Optional
from datetime import datetime, timedelta
import logging
import json
import httpx

from langchain.tools import tool

from app.schemas.risk import (
    RiskAlertLevel,
    RiskAlertType,
)

logger = logging.getLogger(__name__)


# 紧急止损状态存储（实际使用时应使用 Redis）
_emergency_stop_store: Dict[str, Dict[str, Any]] = {}

# 服务配置（实际使用时应从配置文件或环境变量获取）
ORDER_EXECUTOR_URL = "http://localhost:8003"
EMERGENCY_STOP_DURATION_HOURS = 24


async def _get_emergency_stop_status(user_id: str) -> Optional[Dict[str, Any]]:
    """获取紧急止损状态"""
    return _emergency_stop_store.get(user_id)


async def _set_emergency_stop(user_id: str, reason: str, duration_hours: int = 24) -> datetime:
    """设置紧急止损状态"""
    expires_at = datetime.utcnow() + timedelta(hours=duration_hours)
    _emergency_stop_store[user_id] = {
        "timestamp": datetime.utcnow().isoformat(),
        "reason": reason,
        "expires_at": expires_at.isoformat(),
    }

    # TODO: 实现 Redis 存储
    # emergency_key = f"risk:emergency_stop:{user_id}"
    # await redis_client.setex(
    #     emergency_key,
    #     duration_hours * 3600,
    #     json.dumps({
    #         "timestamp": datetime.utcnow().isoformat(),
    #         "reason": reason,
    #     })
    # )

    return expires_at


async def _clear_emergency_stop(user_id: str) -> bool:
    """清除紧急止损状态"""
    if user_id in _emergency_stop_store:
        del _emergency_stop_store[user_id]
        return True

    # TODO: 实现 Redis 删除
    # emergency_key = f"risk:emergency_stop:{user_id}"
    # return await redis_client.delete(emergency_key) > 0

    return False


async def _close_all_positions(user_id: str) -> List[str]:
    """
    关闭所有持仓

    调用 order-executor 服务关闭用户的所有持仓
    """
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{ORDER_EXECUTOR_URL}/api/v1/positions/close-all",
                json={"user_id": user_id},
            )
            response.raise_for_status()
            result = response.json()
            return result.get("closed_positions", [])
    except httpx.ConnectError:
        logger.warning(f"无法连接到 order-executor 服务，跳过关闭持仓")
        return []
    except Exception as e:
        logger.error(f"关闭持仓错误: {str(e)}", exc_info=True)
        return []


async def _cancel_all_orders(user_id: str) -> List[str]:
    """
    取消所有挂单

    调用 order-executor 服务取消用户的所有挂单
    """
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{ORDER_EXECUTOR_URL}/api/v1/orders/cancel-all",
                json={"user_id": user_id},
            )
            response.raise_for_status()
            result = response.json()
            return result.get("cancelled_orders", [])
    except httpx.ConnectError:
        logger.warning(f"无法连接到 order-executor 服务，跳过取消订单")
        return []
    except Exception as e:
        logger.error(f"取消订单错误: {str(e)}", exc_info=True)
        return []


async def _pause_all_strategies(user_id: str) -> List[str]:
    """
    暂停所有策略

    调用 strategy-service 暂停用户的所有运行中的策略
    """
    # TODO: 实现策略暂停逻辑
    logger.info(f"暂停用户 {user_id} 的所有策略")
    return []


async def _create_emergency_alert(user_id: str, reason: str) -> None:
    """创建紧急止损告警"""
    from app.skills.risk.alert import create_risk_alert

    await create_risk_alert(
        user_id=user_id,
        alert_type=RiskAlertType.EMERGENCY.value,
        level=RiskAlertLevel.CRITICAL.value,
        message=f"紧急止损已触发: {reason}",
        details={
            "reason": reason,
            "timestamp": datetime.utcnow().isoformat(),
        }
    )


@tool
async def emergency_stop(
    user_id: str,
    reason: str,
    close_positions: bool = True,
    cancel_orders: bool = True,
    pause_strategies: bool = True,
    duration_hours: int = 24
) -> dict:
    """
    紧急止损

    执行紧急风控操作，包括：
    - 关闭所有持仓
    - 取消所有挂单
    - 暂停所有策略
    - 禁止新交易（指定时间内）

    此操作将立即执行，用于紧急风险控制场景。

    Args:
        user_id: 用户ID
        reason: 触发紧急止损的原因
        close_positions: 是否关闭所有持仓，默认 True
        cancel_orders: 是否取消所有挂单，默认 True
        pause_strategies: 是否暂停所有策略，默认 True
        duration_hours: 交易暂停时长（小时），默认 24 小时

    Returns:
        dict: 包含执行结果的字典
            - success: 是否成功
            - message: 结果说明
            - closed_positions: 已关闭的持仓列表
            - cancelled_orders: 已取消的订单列表
            - paused_strategies: 已暂停的策略列表
            - trading_suspended_until: 交易恢复时间
            - errors: 执行过程中的错误列表
    """
    try:
        logger.warning(
            f"紧急止损触发",
            extra={
                "user_id": user_id,
                "reason": reason,
                "close_positions": close_positions,
                "cancel_orders": cancel_orders,
                "pause_strategies": pause_strategies,
            }
        )

        errors = []
        closed_positions = []
        cancelled_orders = []
        paused_strategies = []

        # 1. 设置紧急止损状态
        expires_at = await _set_emergency_stop(user_id, reason, duration_hours)

        # 2. 关闭所有持仓
        if close_positions:
            try:
                closed_positions = await _close_all_positions(user_id)
                if not closed_positions:
                    logger.info("无持仓需要关闭或关闭操作跳过")
            except Exception as e:
                errors.append(f"关闭持仓失败: {str(e)}")
                logger.error(f"关闭持仓失败: {str(e)}")

        # 3. 取消所有挂单
        if cancel_orders:
            try:
                cancelled_orders = await _cancel_all_orders(user_id)
                if not cancelled_orders:
                    logger.info("无挂单需要取消或取消操作跳过")
            except Exception as e:
                errors.append(f"取消挂单失败: {str(e)}")
                logger.error(f"取消挂单失败: {str(e)}")

        # 4. 暂停所有策略
        if pause_strategies:
            try:
                paused_strategies = await _pause_all_strategies(user_id)
            except Exception as e:
                errors.append(f"暂停策略失败: {str(e)}")
                logger.error(f"暂停策略失败: {str(e)}")

        # 5. 创建紧急告警
        try:
            await _create_emergency_alert(user_id, reason)
        except Exception as e:
            errors.append(f"创建告警失败: {str(e)}")
            logger.error(f"创建告警失败: {str(e)}")

        success = len(errors) == 0

        return {
            "success": success,
            "message": f"紧急止损已执行: {reason}" if success else f"紧急止损执行部分失败",
            "closed_positions": closed_positions,
            "cancelled_orders": cancelled_orders,
            "paused_strategies": paused_strategies,
            "trading_suspended_until": expires_at.isoformat(),
            "duration_hours": duration_hours,
            "errors": errors,
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"紧急止损执行错误: {str(e)}", exc_info=True)
        return {
            "success": False,
            "message": f"紧急止损执行失败: {str(e)}",
            "closed_positions": [],
            "cancelled_orders": [],
            "paused_strategies": [],
            "errors": [str(e)],
            "timestamp": datetime.utcnow().isoformat(),
        }


@tool
async def resume_trading(user_id: str, confirm: bool = False) -> dict:
    """
    恢复交易

    解除紧急止损状态，恢复用户的交易权限。

    Args:
        user_id: 用户ID
        confirm: 确认恢复（必须设为 True 才能执行）

    Returns:
        dict: 包含恢复结果的字典
            - success: 是否成功
            - message: 结果说明
            - trading_resumed_at: 恢复时间
    """
    try:
        # 安全确认
        if not confirm:
            return {
                "success": False,
                "message": "请将 confirm 参数设为 True 以确认恢复交易",
            }

        # 检查当前状态
        status = await _get_emergency_stop_status(user_id)
        if not status:
            return {
                "success": True,
                "message": "账户未处于紧急止损状态，无需恢复",
                "trading_resumed_at": None,
            }

        # 清除紧急止损状态
        cleared = await _clear_emergency_stop(user_id)

        if cleared:
            logger.info(
                f"恢复交易",
                extra={
                    "user_id": user_id,
                    "previous_reason": status.get("reason"),
                }
            )

            return {
                "success": True,
                "message": "交易已恢复",
                "trading_resumed_at": datetime.utcnow().isoformat(),
                "previous_stop_reason": status.get("reason"),
            }
        else:
            return {
                "success": False,
                "message": "恢复交易失败，请稍后重试",
            }

    except Exception as e:
        logger.error(f"恢复交易错误: {str(e)}", exc_info=True)
        return {
            "success": False,
            "message": f"恢复交易失败: {str(e)}",
        }


@tool
async def get_emergency_status(user_id: str) -> dict:
    """
    获取紧急止损状态

    查询用户当前的紧急止损状态。

    Args:
        user_id: 用户ID

    Returns:
        dict: 包含状态信息的字典
            - is_stopped: 是否处于紧急止损状态
            - reason: 触发原因
            - stopped_at: 触发时间
            - expires_at: 过期时间
            - remaining_hours: 剩余时间（小时）
    """
    try:
        status = await _get_emergency_stop_status(user_id)

        if not status:
            return {
                "user_id": user_id,
                "is_stopped": False,
                "reason": None,
                "stopped_at": None,
                "expires_at": None,
                "remaining_hours": 0,
                "message": "账户交易正常",
            }

        # 计算剩余时间
        expires_at = datetime.fromisoformat(status["expires_at"])
        now = datetime.utcnow()

        if now >= expires_at:
            # 已过期，自动清除
            await _clear_emergency_stop(user_id)
            return {
                "user_id": user_id,
                "is_stopped": False,
                "reason": None,
                "stopped_at": None,
                "expires_at": None,
                "remaining_hours": 0,
                "message": "紧急止损已过期，交易已自动恢复",
            }

        remaining = expires_at - now
        remaining_hours = remaining.total_seconds() / 3600

        return {
            "user_id": user_id,
            "is_stopped": True,
            "reason": status.get("reason"),
            "stopped_at": status.get("timestamp"),
            "expires_at": status.get("expires_at"),
            "remaining_hours": round(remaining_hours, 1),
            "message": f"账户处于紧急止损状态，剩余 {remaining_hours:.1f} 小时",
        }

    except Exception as e:
        logger.error(f"获取紧急止损状态错误: {str(e)}", exc_info=True)
        return {
            "user_id": user_id,
            "is_stopped": False,
            "error": str(e),
            "message": f"获取状态失败: {str(e)}",
        }


@tool
async def extend_emergency_stop(
    user_id: str,
    additional_hours: int,
    reason: Optional[str] = None
) -> dict:
    """
    延长紧急止损时间

    延长现有紧急止损的持续时间。

    Args:
        user_id: 用户ID
        additional_hours: 额外延长的小时数
        reason: 延长原因（可选）

    Returns:
        dict: 包含延长结果的字典
            - success: 是否成功
            - new_expires_at: 新的过期时间
            - message: 结果说明
    """
    try:
        status = await _get_emergency_stop_status(user_id)

        if not status:
            return {
                "success": False,
                "message": "账户未处于紧急止损状态，无法延长",
            }

        # 计算新的过期时间
        current_expires_at = datetime.fromisoformat(status["expires_at"])
        new_expires_at = current_expires_at + timedelta(hours=additional_hours)

        # 更新状态
        original_reason = status.get("reason", "")
        updated_reason = f"{original_reason} | 延长: {reason}" if reason else original_reason

        _emergency_stop_store[user_id] = {
            "timestamp": status.get("timestamp"),
            "reason": updated_reason,
            "expires_at": new_expires_at.isoformat(),
        }

        logger.info(
            f"延长紧急止损",
            extra={
                "user_id": user_id,
                "additional_hours": additional_hours,
                "new_expires_at": new_expires_at.isoformat(),
            }
        )

        return {
            "success": True,
            "new_expires_at": new_expires_at.isoformat(),
            "additional_hours": additional_hours,
            "message": f"紧急止损已延长 {additional_hours} 小时，新过期时间: {new_expires_at.isoformat()}",
        }

    except Exception as e:
        logger.error(f"延长紧急止损错误: {str(e)}", exc_info=True)
        return {
            "success": False,
            "message": f"延长失败: {str(e)}",
        }


# 导出工具函数列表
EMERGENCY_TOOLS = [
    emergency_stop,
    resume_trading,
    get_emergency_status,
    extend_emergency_stop,
]
