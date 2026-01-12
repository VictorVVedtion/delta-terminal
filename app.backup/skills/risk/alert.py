"""
风险告警技能

提供告警创建、获取、确认等功能。
"""
from typing import Any, Dict, List, Optional
from datetime import datetime
import logging
import json
import uuid

from langchain.tools import tool

from app.schemas.risk import (
    RiskAlertLevel,
    RiskAlertType,
    RiskAlert,
)

logger = logging.getLogger(__name__)


# 模拟告警存储（实际使用时应使用 Redis）
_alerts_store: Dict[str, Dict[str, RiskAlert]] = {}


async def _save_alert(user_id: str, alert: RiskAlert) -> None:
    """
    保存告警到存储

    实际使用时应保存到 Redis
    """
    if user_id not in _alerts_store:
        _alerts_store[user_id] = {}
    _alerts_store[user_id][alert.id] = alert

    # TODO: 实现 Redis 存储
    # alert_key = f"risk:alerts:{user_id}:{alert.id}"
    # await redis_client.setex(alert_key, 86400 * 7, alert.model_dump_json())
    # alerts_list_key = f"risk:alerts:list:{user_id}"
    # await redis_client.zadd(alerts_list_key, {alert.id: datetime.utcnow().timestamp()})


async def _get_alert(user_id: str, alert_id: str) -> Optional[RiskAlert]:
    """获取告警"""
    if user_id in _alerts_store and alert_id in _alerts_store[user_id]:
        return _alerts_store[user_id][alert_id]
    return None


async def _get_user_alerts(user_id: str, acknowledged: Optional[bool] = None) -> List[RiskAlert]:
    """获取用户告警列表"""
    if user_id not in _alerts_store:
        return []

    alerts = list(_alerts_store[user_id].values())

    # 过滤确认状态
    if acknowledged is not None:
        alerts = [a for a in alerts if a.acknowledged == acknowledged]

    # 按时间倒序排列
    alerts.sort(key=lambda a: a.created_at, reverse=True)

    return alerts


async def _send_alert_notification(alert: RiskAlert) -> None:
    """
    发送告警通知

    实际使用时应实现 Webhook、邮件、短信等通知
    """
    logger.info(
        f"告警通知 [{alert.level.value.upper()}] {alert.type.value}: {alert.message}",
        extra={
            "alert_id": alert.id,
            "user_id": alert.user_id,
            "alert_type": alert.type.value,
            "risk_level": alert.level.value,
        }
    )

    # TODO: 实现 Webhook 通知
    # if settings.alert_webhook_url:
    #     async with httpx.AsyncClient() as client:
    #         await client.post(settings.alert_webhook_url, json=alert.model_dump())


@tool
async def create_risk_alert(
    user_id: str,
    alert_type: str,
    level: str,
    message: str,
    details: Optional[dict] = None
) -> dict:
    """
    创建风险告警

    生成新的风险告警并保存到系统中，同时发送通知。

    Args:
        user_id: 用户ID
        alert_type: 告警类型，可选值：
            - position_limit: 持仓限制
            - daily_loss: 日亏损限制
            - drawdown: 回撤限制
            - leverage: 杠杆限制
            - order_size: 订单大小限制
            - order_frequency: 订单频率限制
            - consecutive_losses: 连续亏损
            - emergency: 紧急止损
            - margin_call: 保证金预警
            - liquidation: 清算风险
        level: 告警等级，可选值：low, medium, high, critical
        message: 告警消息
        details: 详细信息（可选）

    Returns:
        dict: 包含创建结果的字典
            - success: 是否成功
            - alert_id: 告警ID
            - message: 结果说明
    """
    try:
        # 验证告警类型
        try:
            alert_type_enum = RiskAlertType(alert_type)
        except ValueError:
            valid_types = [t.value for t in RiskAlertType]
            return {
                "success": False,
                "message": f"无效的告警类型: {alert_type}，有效类型: {valid_types}",
            }

        # 验证告警等级
        try:
            level_enum = RiskAlertLevel(level)
        except ValueError:
            valid_levels = [l.value for l in RiskAlertLevel]
            return {
                "success": False,
                "message": f"无效的告警等级: {level}，有效等级: {valid_levels}",
            }

        # 创建告警
        alert_id = str(uuid.uuid4())
        alert = RiskAlert(
            id=alert_id,
            user_id=user_id,
            type=alert_type_enum,
            level=level_enum,
            message=message,
            details=details or {},
            acknowledged=False,
            created_at=datetime.utcnow(),
        )

        # 保存告警
        await _save_alert(user_id, alert)

        # 发送通知
        await _send_alert_notification(alert)

        logger.info(
            f"创建告警: {alert_id}",
            extra={
                "alert_id": alert_id,
                "user_id": user_id,
                "alert_type": alert_type,
                "level": level,
            }
        )

        return {
            "success": True,
            "alert_id": alert_id,
            "alert_type": alert_type,
            "level": level,
            "message": f"告警已创建: {message}",
            "created_at": alert.created_at.isoformat(),
        }

    except Exception as e:
        logger.error(f"创建告警错误: {str(e)}", exc_info=True)
        return {
            "success": False,
            "message": f"创建告警失败: {str(e)}",
        }


@tool
async def get_active_alerts(
    user_id: str,
    level_filter: Optional[str] = None,
    type_filter: Optional[str] = None,
    limit: int = 50
) -> list:
    """
    获取活跃告警

    返回用户未确认的活跃告警列表。

    Args:
        user_id: 用户ID
        level_filter: 按等级过滤（可选），如 'high', 'critical'
        type_filter: 按类型过滤（可选），如 'position_limit', 'daily_loss'
        limit: 返回数量限制，默认 50

    Returns:
        list: 告警列表，每个告警包含：
            - alert_id: 告警ID
            - type: 告警类型
            - level: 告警等级
            - message: 告警消息
            - details: 详细信息
            - created_at: 创建时间
    """
    try:
        # 获取未确认的告警
        alerts = await _get_user_alerts(user_id, acknowledged=False)

        # 按等级过滤
        if level_filter:
            try:
                level_enum = RiskAlertLevel(level_filter)
                alerts = [a for a in alerts if a.level == level_enum]
            except ValueError:
                pass  # 忽略无效的过滤器

        # 按类型过滤
        if type_filter:
            try:
                type_enum = RiskAlertType(type_filter)
                alerts = [a for a in alerts if a.type == type_enum]
            except ValueError:
                pass  # 忽略无效的过滤器

        # 限制数量
        alerts = alerts[:limit]

        # 格式化输出
        result = []
        for alert in alerts:
            result.append({
                "alert_id": alert.id,
                "type": alert.type.value,
                "level": alert.level.value,
                "message": alert.message,
                "details": alert.details,
                "symbol": alert.symbol,
                "strategy_id": alert.strategy_id,
                "created_at": alert.created_at.isoformat(),
            })

        return result

    except Exception as e:
        logger.error(f"获取活跃告警错误: {str(e)}", exc_info=True)
        return []


@tool
async def acknowledge_alert(alert_id: str, user_id: str) -> dict:
    """
    确认告警

    将指定告警标记为已确认状态。

    Args:
        alert_id: 告警ID
        user_id: 用户ID

    Returns:
        dict: 包含确认结果的字典
            - success: 是否成功
            - alert_id: 告警ID
            - acknowledged_at: 确认时间
            - message: 结果说明
    """
    try:
        alert = await _get_alert(user_id, alert_id)

        if not alert:
            return {
                "success": False,
                "alert_id": alert_id,
                "message": f"告警不存在: {alert_id}",
            }

        if alert.acknowledged:
            return {
                "success": True,
                "alert_id": alert_id,
                "acknowledged_at": alert.acknowledged_at.isoformat() if alert.acknowledged_at else None,
                "message": "告警已经被确认过",
            }

        # 更新告警状态
        alert.acknowledged = True
        alert.acknowledged_at = datetime.utcnow()

        # 保存更新
        await _save_alert(user_id, alert)

        logger.info(
            f"确认告警: {alert_id}",
            extra={
                "alert_id": alert_id,
                "user_id": user_id,
            }
        )

        return {
            "success": True,
            "alert_id": alert_id,
            "acknowledged_at": alert.acknowledged_at.isoformat(),
            "message": "告警已确认",
        }

    except Exception as e:
        logger.error(f"确认告警错误: {str(e)}", exc_info=True)
        return {
            "success": False,
            "alert_id": alert_id,
            "message": f"确认告警失败: {str(e)}",
        }


@tool
async def get_alert_summary(user_id: str) -> dict:
    """
    获取告警摘要

    返回用户的告警统计信息。

    Args:
        user_id: 用户ID

    Returns:
        dict: 包含告警统计的字典
            - total_active: 活跃告警总数
            - by_level: 按等级分组的数量
            - by_type: 按类型分组的数量
            - latest_alerts: 最近的告警列表
    """
    try:
        # 获取未确认的告警
        alerts = await _get_user_alerts(user_id, acknowledged=False)

        # 按等级统计
        by_level = {}
        for level in RiskAlertLevel:
            count = len([a for a in alerts if a.level == level])
            by_level[level.value] = count

        # 按类型统计
        by_type = {}
        for alert_type in RiskAlertType:
            count = len([a for a in alerts if a.type == alert_type])
            if count > 0:
                by_type[alert_type.value] = count

        # 最近的告警
        latest_alerts = []
        for alert in alerts[:5]:
            latest_alerts.append({
                "alert_id": alert.id,
                "type": alert.type.value,
                "level": alert.level.value,
                "message": alert.message,
                "created_at": alert.created_at.isoformat(),
            })

        return {
            "user_id": user_id,
            "total_active": len(alerts),
            "by_level": by_level,
            "by_type": by_type,
            "latest_alerts": latest_alerts,
            "timestamp": datetime.utcnow().isoformat(),
        }

    except Exception as e:
        logger.error(f"获取告警摘要错误: {str(e)}", exc_info=True)
        return {
            "user_id": user_id,
            "total_active": 0,
            "by_level": {},
            "by_type": {},
            "latest_alerts": [],
            "error": str(e),
        }


@tool
async def clear_old_alerts(
    user_id: str,
    days: int = 7
) -> dict:
    """
    清理旧告警

    删除超过指定天数的已确认告警。

    Args:
        user_id: 用户ID
        days: 保留天数，默认 7 天

    Returns:
        dict: 包含清理结果的字典
            - success: 是否成功
            - removed_count: 删除的告警数量
            - message: 结果说明
    """
    try:
        if user_id not in _alerts_store:
            return {
                "success": True,
                "removed_count": 0,
                "message": "无告警需要清理",
            }

        cutoff_time = datetime.utcnow().timestamp() - (days * 86400)
        removed_count = 0

        alerts_to_remove = []
        for alert_id, alert in _alerts_store[user_id].items():
            # 只删除已确认且超过保留期的告警
            if alert.acknowledged and alert.created_at.timestamp() < cutoff_time:
                alerts_to_remove.append(alert_id)

        for alert_id in alerts_to_remove:
            del _alerts_store[user_id][alert_id]
            removed_count += 1

        logger.info(
            f"清理旧告警: {removed_count} 条",
            extra={
                "user_id": user_id,
                "removed_count": removed_count,
                "days": days,
            }
        )

        return {
            "success": True,
            "removed_count": removed_count,
            "message": f"已清理 {removed_count} 条超过 {days} 天的已确认告警",
        }

    except Exception as e:
        logger.error(f"清理旧告警错误: {str(e)}", exc_info=True)
        return {
            "success": False,
            "removed_count": 0,
            "message": f"清理失败: {str(e)}",
        }


# 导出工具函数列表
ALERT_TOOLS = [
    create_risk_alert,
    get_active_alerts,
    acknowledge_alert,
    get_alert_summary,
    clear_old_alerts,
]
