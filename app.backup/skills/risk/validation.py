"""
订单验证技能

提供订单风险验证、仓位限制检查、杠杆限制检查等功能。
"""
from typing import Any, Dict, Optional
from datetime import datetime
import logging
import json
import uuid

from langchain.tools import tool

from app.schemas.risk import (
    RiskAlertLevel,
    RiskLimits,
)

logger = logging.getLogger(__name__)


# 默认风控限制配置
DEFAULT_RISK_LIMITS = RiskLimits(
    max_position_size=100000.0,
    max_total_position=500000.0,
    max_position_concentration=0.3,
    max_daily_loss=10000.0,
    max_daily_loss_percent=0.05,
    max_drawdown=75000.0,
    max_drawdown_percent=0.15,
    max_order_size=50000.0,
    min_order_size=10.0,
    max_leverage=10.0,
    max_order_frequency=60,
    max_consecutive_losses=5,
)


def _get_risk_limits() -> RiskLimits:
    """获取风控限制配置（实际使用时应从配置服务或数据库加载）"""
    return DEFAULT_RISK_LIMITS


def _evaluate_risk_level(utilization: float) -> RiskAlertLevel:
    """根据使用率评估风险等级"""
    if utilization >= 0.9:
        return RiskAlertLevel.CRITICAL
    elif utilization >= 0.7:
        return RiskAlertLevel.HIGH
    elif utilization >= 0.5:
        return RiskAlertLevel.MEDIUM
    else:
        return RiskAlertLevel.LOW


async def _get_user_positions(user_id: str) -> Dict[str, Any]:
    """
    获取用户持仓数据

    实际使用时应从 Redis 或数据库加载
    """
    # TODO: 实现从 Redis 获取持仓数据
    # redis_key = f"risk:positions:{user_id}"
    # positions_data = await redis_client.get(redis_key)
    # return json.loads(positions_data) if positions_data else {}
    return {}


async def _get_user_pnl(user_id: str) -> Dict[str, Any]:
    """
    获取用户盈亏数据

    实际使用时应从 Redis 或数据库加载
    """
    # TODO: 实现从 Redis 获取盈亏数据
    # redis_key = f"risk:pnl:{user_id}"
    # pnl_data = await redis_client.get(redis_key)
    # return json.loads(pnl_data) if pnl_data else {}
    return {
        "realized_pnl_today": 0.0,
        "unrealized_pnl": 0.0,
        "equity": 100000.0,
        "initial_equity": 100000.0,
        "peak_equity": 100000.0,
    }


async def _check_emergency_stop(user_id: str) -> bool:
    """
    检查用户是否处于紧急止损状态

    实际使用时应从 Redis 检查
    """
    # TODO: 实现从 Redis 检查紧急止损状态
    # redis_key = f"risk:emergency_stop:{user_id}"
    # return await redis_client.exists(redis_key)
    return False


@tool
async def validate_order(
    symbol: str,
    side: str,
    amount: float,
    price: float,
    user_id: str,
    leverage: Optional[float] = None
) -> dict:
    """
    验证订单是否符合风险限制

    执行全面的风控检查，包括：
    - 紧急止损状态检查
    - 订单大小限制
    - 仓位限制
    - 日交易亏损限制
    - 最大回撤限制
    - 杠杆限制

    Args:
        symbol: 交易对，如 'BTC/USDT'
        side: 订单方向，'buy' 或 'sell'
        amount: 订单数量
        price: 订单价格
        user_id: 用户ID
        leverage: 杠杆倍数（可选）

    Returns:
        dict: 包含验证结果的字典
            - valid: 是否通过验证
            - rejected_reason: 拒绝原因（如果未通过）
            - risk_level: 风险等级
            - warnings: 警告信息列表
            - order_value_usdt: 订单价值（USDT）
            - checked_rules: 已检查的规则数量
    """
    try:
        limits = _get_risk_limits()
        warnings = []

        # 检查紧急止损状态
        if await _check_emergency_stop(user_id):
            return {
                "valid": False,
                "rejected_reason": "交易已暂停：账户处于紧急止损状态",
                "risk_level": RiskAlertLevel.CRITICAL.value,
                "warnings": ["账户处于紧急止损状态，24小时内禁止交易"],
            }

        # 获取用户数据
        positions = await _get_user_positions(user_id)
        pnl_data = await _get_user_pnl(user_id)

        # 计算订单价值
        order_value_usdt = amount * price

        # 1. 检查订单大小限制
        if order_value_usdt > limits.max_order_size:
            return {
                "valid": False,
                "rejected_reason": f"订单金额超限：{order_value_usdt:.2f} USDT > {limits.max_order_size:.2f} USDT",
                "risk_level": RiskAlertLevel.HIGH.value,
                "warnings": warnings,
                "order_value_usdt": order_value_usdt,
            }

        if order_value_usdt < limits.min_order_size:
            return {
                "valid": False,
                "rejected_reason": f"订单金额过小：{order_value_usdt:.2f} USDT < {limits.min_order_size:.2f} USDT",
                "risk_level": RiskAlertLevel.LOW.value,
                "warnings": warnings,
                "order_value_usdt": order_value_usdt,
            }

        # 2. 检查仓位限制
        symbol_upper = symbol.upper()
        current_position_usdt = positions.get(symbol_upper, {}).get("position_value_usdt", 0.0)
        total_position_usdt = sum(p.get("position_value_usdt", 0.0) for p in positions.values())

        new_position_usdt = current_position_usdt + order_value_usdt
        new_total_position_usdt = total_position_usdt + order_value_usdt

        # 单币种仓位限制
        if new_position_usdt > limits.max_position_size:
            return {
                "valid": False,
                "rejected_reason": f"单币种仓位超限 {symbol}: {new_position_usdt:.2f} USDT > {limits.max_position_size:.2f} USDT",
                "risk_level": RiskAlertLevel.HIGH.value,
                "warnings": warnings,
                "order_value_usdt": order_value_usdt,
            }

        # 总仓位限制
        if new_total_position_usdt > limits.max_total_position:
            return {
                "valid": False,
                "rejected_reason": f"总仓位超限：{new_total_position_usdt:.2f} USDT > {limits.max_total_position:.2f} USDT",
                "risk_level": RiskAlertLevel.CRITICAL.value,
                "warnings": warnings,
                "order_value_usdt": order_value_usdt,
            }

        # 仓位集中度检查
        if new_total_position_usdt > 0:
            concentration = new_position_usdt / new_total_position_usdt
            if concentration > limits.max_position_concentration:
                return {
                    "valid": False,
                    "rejected_reason": f"仓位集中度过高 {symbol}: {concentration:.2%} > {limits.max_position_concentration:.2%}",
                    "risk_level": RiskAlertLevel.MEDIUM.value,
                    "warnings": warnings,
                    "order_value_usdt": order_value_usdt,
                }

        # 3. 检查日亏损限制
        daily_pnl = pnl_data.get("realized_pnl_today", 0.0)
        initial_equity = pnl_data.get("initial_equity", 0.0)

        if daily_pnl < 0:
            daily_loss = abs(daily_pnl)
            if daily_loss >= limits.max_daily_loss:
                return {
                    "valid": False,
                    "rejected_reason": f"日亏损超限：{daily_loss:.2f} USDT >= {limits.max_daily_loss:.2f} USDT",
                    "risk_level": RiskAlertLevel.CRITICAL.value,
                    "warnings": warnings,
                    "order_value_usdt": order_value_usdt,
                }

            if initial_equity > 0:
                daily_loss_pct = daily_loss / initial_equity
                if daily_loss_pct >= limits.max_daily_loss_percent:
                    return {
                        "valid": False,
                        "rejected_reason": f"日亏损比例超限：{daily_loss_pct:.2%} >= {limits.max_daily_loss_percent:.2%}",
                        "risk_level": RiskAlertLevel.CRITICAL.value,
                        "warnings": warnings,
                        "order_value_usdt": order_value_usdt,
                    }

        # 4. 检查回撤限制
        current_equity = pnl_data.get("equity", 0.0)
        peak_equity = pnl_data.get("peak_equity", current_equity)

        if peak_equity > 0 and current_equity < peak_equity:
            drawdown_pct = (peak_equity - current_equity) / peak_equity
            if drawdown_pct >= limits.max_drawdown_percent:
                return {
                    "valid": False,
                    "rejected_reason": f"回撤超限：{drawdown_pct:.2%} >= {limits.max_drawdown_percent:.2%}",
                    "risk_level": RiskAlertLevel.CRITICAL.value,
                    "warnings": warnings,
                    "order_value_usdt": order_value_usdt,
                }

        # 5. 检查杠杆限制
        if leverage is not None and leverage > limits.max_leverage:
            return {
                "valid": False,
                "rejected_reason": f"杠杆超限：{leverage}x > {limits.max_leverage}x",
                "risk_level": RiskAlertLevel.HIGH.value,
                "warnings": warnings,
                "order_value_usdt": order_value_usdt,
            }

        # 评估整体风险等级
        position_utilization = new_total_position_usdt / limits.max_total_position if limits.max_total_position > 0 else 0
        risk_level = _evaluate_risk_level(position_utilization)

        # 添加警告
        if position_utilization >= 0.7:
            warnings.append(f"总仓位使用率较高: {position_utilization:.1%}")
        if new_position_usdt / limits.max_position_size >= 0.7:
            warnings.append(f"{symbol} 仓位使用率较高")

        return {
            "valid": True,
            "rejected_reason": None,
            "risk_level": risk_level.value,
            "warnings": warnings,
            "order_value_usdt": order_value_usdt,
            "checked_rules": 5,
            "metadata": {
                "position_utilization": position_utilization,
                "order_value_usdt": order_value_usdt,
            }
        }

    except Exception as e:
        logger.error(f"订单验证错误: {str(e)}", exc_info=True)
        return {
            "valid": False,
            "rejected_reason": f"验证错误: {str(e)}",
            "risk_level": RiskAlertLevel.HIGH.value,
            "warnings": [],
        }


@tool
async def check_position_limits(
    user_id: str,
    symbol: str,
    new_position_size: float
) -> dict:
    """
    检查仓位限制

    验证新仓位是否符合单币种和总仓位限制。

    Args:
        user_id: 用户ID
        symbol: 交易对，如 'BTC/USDT'
        new_position_size: 新仓位大小（USDT）

    Returns:
        dict: 包含检查结果的字典
            - within_limits: 是否在限制范围内
            - risk_level: 风险等级
            - current_position_usdt: 当前仓位价值
            - max_position_usdt: 最大允许仓位
            - utilization: 仓位使用率
            - violations: 违规列表
            - warnings: 警告列表
    """
    try:
        limits = _get_risk_limits()
        positions = await _get_user_positions(user_id)

        symbol_upper = symbol.upper()
        current_position_usdt = positions.get(symbol_upper, {}).get("position_value_usdt", 0.0)
        total_position_usdt = sum(p.get("position_value_usdt", 0.0) for p in positions.values())

        violations = []
        warnings = []

        # 计算新的仓位
        new_total = total_position_usdt - current_position_usdt + new_position_size

        # 检查单币种限制
        if new_position_size > limits.max_position_size:
            violations.append(
                f"单币种仓位超限 {symbol}: {new_position_size:.2f} > {limits.max_position_size:.2f} USDT"
            )
        elif new_position_size / limits.max_position_size >= 0.8:
            warnings.append(f"{symbol} 仓位接近限制 ({new_position_size / limits.max_position_size:.1%})")

        # 检查总仓位限制
        if new_total > limits.max_total_position:
            violations.append(
                f"总仓位超限: {new_total:.2f} > {limits.max_total_position:.2f} USDT"
            )
        elif new_total / limits.max_total_position >= 0.8:
            warnings.append(f"总仓位接近限制 ({new_total / limits.max_total_position:.1%})")

        # 检查集中度
        if new_total > 0:
            concentration = new_position_size / new_total
            if concentration > limits.max_position_concentration:
                violations.append(
                    f"仓位集中度超限 {symbol}: {concentration:.2%} > {limits.max_position_concentration:.2%}"
                )

        utilization = new_total / limits.max_total_position if limits.max_total_position > 0 else 0
        risk_level = _evaluate_risk_level(utilization)

        return {
            "within_limits": len(violations) == 0,
            "risk_level": risk_level.value,
            "current_position_usdt": current_position_usdt,
            "new_position_usdt": new_position_size,
            "total_position_usdt": new_total,
            "max_position_usdt": limits.max_position_size,
            "max_total_position_usdt": limits.max_total_position,
            "utilization": utilization,
            "violations": violations,
            "warnings": warnings,
        }

    except Exception as e:
        logger.error(f"仓位限制检查错误: {str(e)}", exc_info=True)
        return {
            "within_limits": False,
            "risk_level": RiskAlertLevel.HIGH.value,
            "violations": [f"检查错误: {str(e)}"],
            "warnings": [],
        }


@tool
async def check_leverage(
    user_id: str,
    symbol: str,
    leverage: float
) -> dict:
    """
    检查杠杆限制

    验证请求的杠杆倍数是否在允许范围内。

    Args:
        user_id: 用户ID
        symbol: 交易对，如 'BTC/USDT'
        leverage: 请求的杠杆倍数

    Returns:
        dict: 包含检查结果的字典
            - within_limits: 是否在限制范围内
            - current_leverage: 请求的杠杆
            - max_leverage: 最大允许杠杆
            - risk_level: 风险等级
            - message: 提示信息
    """
    try:
        limits = _get_risk_limits()

        # 检查杠杆是否在有效范围内
        if leverage < 1:
            return {
                "within_limits": False,
                "current_leverage": leverage,
                "max_leverage": limits.max_leverage,
                "risk_level": RiskAlertLevel.MEDIUM.value,
                "message": "杠杆必须大于等于 1",
            }

        if leverage > limits.max_leverage:
            return {
                "within_limits": False,
                "current_leverage": leverage,
                "max_leverage": limits.max_leverage,
                "risk_level": RiskAlertLevel.HIGH.value,
                "message": f"杠杆 {leverage}x 超过最大限制 {limits.max_leverage}x",
            }

        # 评估风险等级
        leverage_utilization = leverage / limits.max_leverage
        risk_level = _evaluate_risk_level(leverage_utilization)

        message = "杠杆在允许范围内"
        if leverage_utilization >= 0.8:
            message = f"杠杆较高 ({leverage}x)，请注意风险控制"

        return {
            "within_limits": True,
            "current_leverage": leverage,
            "max_leverage": limits.max_leverage,
            "risk_level": risk_level.value,
            "message": message,
        }

    except Exception as e:
        logger.error(f"杠杆检查错误: {str(e)}", exc_info=True)
        return {
            "within_limits": False,
            "current_leverage": leverage,
            "max_leverage": 0,
            "risk_level": RiskAlertLevel.HIGH.value,
            "message": f"检查错误: {str(e)}",
        }


# 导出工具函数列表
VALIDATION_TOOLS = [
    validate_order,
    check_position_limits,
    check_leverage,
]
