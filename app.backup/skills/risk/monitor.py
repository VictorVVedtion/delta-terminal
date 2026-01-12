"""
风险监控技能

提供日亏损检查、回撤监控、风险指标获取、VaR计算等功能。
"""
from typing import Any, Dict, List, Optional
from datetime import datetime
import logging
import math
import json

from langchain.tools import tool

from app.schemas.risk import (
    RiskAlertLevel,
    RiskLimits,
    PositionRiskMetrics,
    PnLRiskMetrics,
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
    """获取风控限制配置"""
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
    """获取用户持仓数据"""
    # TODO: 实现从 Redis 获取持仓数据
    return {}


async def _get_user_pnl(user_id: str) -> Dict[str, Any]:
    """获取用户盈亏数据"""
    # TODO: 实现从 Redis 获取盈亏数据
    return {
        "realized_pnl_today": 0.0,
        "unrealized_pnl": 0.0,
        "equity": 100000.0,
        "initial_equity": 100000.0,
        "peak_equity": 100000.0,
        "consecutive_losses": 0,
        "total_trades": 0,
        "winning_trades": 0,
    }


async def _get_historical_returns(user_id: str, days: int = 30) -> List[float]:
    """获取历史收益率数据用于 VaR 计算"""
    # TODO: 实现从数据库获取历史收益率
    # 返回模拟数据用于演示
    import random
    random.seed(42)  # 固定种子以获得一致结果
    return [random.gauss(0.001, 0.02) for _ in range(days)]


async def _get_active_alerts_count(user_id: str) -> int:
    """获取活跃告警数量"""
    # TODO: 实现从 Redis 获取活跃告警数量
    return 0


@tool
async def check_daily_loss(user_id: str) -> dict:
    """
    检查日亏损限制

    评估用户当日的盈亏状况，判断是否超过日亏损限制。

    Args:
        user_id: 用户ID

    Returns:
        dict: 包含检查结果的字典
            - within_limits: 是否在限制范围内
            - risk_level: 风险等级
            - daily_pnl: 当日盈亏
            - daily_loss: 日亏损金额（正数表示亏损）
            - daily_loss_percentage: 日亏损比例
            - max_daily_loss_usdt: 最大日亏损限制（USDT）
            - max_daily_loss_percentage: 最大日亏损比例限制
            - loss_utilization: 亏损使用率
            - message: 状态说明
    """
    try:
        limits = _get_risk_limits()
        pnl_data = await _get_user_pnl(user_id)

        daily_pnl = pnl_data.get("realized_pnl_today", 0.0)
        initial_equity = pnl_data.get("initial_equity", 0.0)

        # 如果盈利，直接返回低风险
        if daily_pnl >= 0:
            return {
                "within_limits": True,
                "risk_level": RiskAlertLevel.LOW.value,
                "daily_pnl": daily_pnl,
                "daily_loss": 0.0,
                "daily_loss_percentage": 0.0,
                "max_daily_loss_usdt": limits.max_daily_loss,
                "max_daily_loss_percentage": limits.max_daily_loss_percent,
                "loss_utilization": 0.0,
                "message": f"当日盈利 {daily_pnl:.2f} USDT",
            }

        # 计算亏损
        daily_loss = abs(daily_pnl)
        daily_loss_pct = daily_loss / initial_equity if initial_equity > 0 else 0.0

        # 计算使用率（取两者中较高的）
        loss_util_absolute = daily_loss / limits.max_daily_loss if limits.max_daily_loss > 0 else 0
        loss_util_pct = daily_loss_pct / limits.max_daily_loss_percent if limits.max_daily_loss_percent > 0 else 0
        loss_utilization = max(loss_util_absolute, loss_util_pct)

        # 检查是否超限
        within_limits = True
        message = f"当日亏损 {daily_loss:.2f} USDT ({daily_loss_pct:.2%})"

        if daily_loss >= limits.max_daily_loss:
            within_limits = False
            message = f"日亏损超限：{daily_loss:.2f} USDT >= {limits.max_daily_loss:.2f} USDT"
        elif daily_loss_pct >= limits.max_daily_loss_percent:
            within_limits = False
            message = f"日亏损比例超限：{daily_loss_pct:.2%} >= {limits.max_daily_loss_percent:.2%}"

        risk_level = _evaluate_risk_level(loss_utilization)

        return {
            "within_limits": within_limits,
            "risk_level": risk_level.value,
            "daily_pnl": daily_pnl,
            "daily_loss": daily_loss,
            "daily_loss_percentage": daily_loss_pct,
            "max_daily_loss_usdt": limits.max_daily_loss,
            "max_daily_loss_percentage": limits.max_daily_loss_percent,
            "loss_utilization": loss_utilization,
            "message": message,
        }

    except Exception as e:
        logger.error(f"日亏损检查错误: {str(e)}", exc_info=True)
        return {
            "within_limits": False,
            "risk_level": RiskAlertLevel.HIGH.value,
            "message": f"检查错误: {str(e)}",
        }


@tool
async def check_drawdown(user_id: str) -> dict:
    """
    检查最大回撤

    评估用户的权益回撤情况，判断是否超过最大回撤限制。

    Args:
        user_id: 用户ID

    Returns:
        dict: 包含检查结果的字典
            - within_limits: 是否在限制范围内
            - risk_level: 风险等级
            - current_equity: 当前权益
            - peak_equity: 峰值权益
            - drawdown: 回撤金额
            - drawdown_percentage: 回撤比例
            - max_drawdown_percentage: 最大回撤比例限制
            - message: 状态说明
    """
    try:
        limits = _get_risk_limits()
        pnl_data = await _get_user_pnl(user_id)

        current_equity = pnl_data.get("equity", 0.0)
        peak_equity = pnl_data.get("peak_equity", current_equity)

        # 如果当前权益高于峰值，没有回撤
        if current_equity >= peak_equity:
            return {
                "within_limits": True,
                "risk_level": RiskAlertLevel.LOW.value,
                "current_equity": current_equity,
                "peak_equity": peak_equity,
                "drawdown": 0.0,
                "drawdown_percentage": 0.0,
                "max_drawdown_percentage": limits.max_drawdown_percent,
                "message": "当前无回撤，权益处于峰值",
            }

        # 计算回撤
        drawdown = peak_equity - current_equity
        drawdown_pct = drawdown / peak_equity if peak_equity > 0 else 0.0

        # 计算使用率
        drawdown_utilization = drawdown_pct / limits.max_drawdown_percent if limits.max_drawdown_percent > 0 else 0

        # 检查是否超限
        within_limits = drawdown_pct < limits.max_drawdown_percent
        message = f"当前回撤 {drawdown:.2f} USDT ({drawdown_pct:.2%})"

        if not within_limits:
            message = f"回撤超限：{drawdown_pct:.2%} >= {limits.max_drawdown_percent:.2%}"

        risk_level = _evaluate_risk_level(drawdown_utilization)

        return {
            "within_limits": within_limits,
            "risk_level": risk_level.value,
            "current_equity": current_equity,
            "peak_equity": peak_equity,
            "drawdown": drawdown,
            "drawdown_percentage": drawdown_pct,
            "max_drawdown_percentage": limits.max_drawdown_percent,
            "message": message,
        }

    except Exception as e:
        logger.error(f"回撤检查错误: {str(e)}", exc_info=True)
        return {
            "within_limits": False,
            "risk_level": RiskAlertLevel.HIGH.value,
            "message": f"检查错误: {str(e)}",
        }


@tool
async def get_risk_metrics(user_id: str) -> dict:
    """
    获取风险指标概览

    返回用户的综合风险指标，包括持仓、盈亏、告警等多个维度。

    Args:
        user_id: 用户ID

    Returns:
        dict: 包含风险指标的字典
            - user_id: 用户ID
            - timestamp: 计算时间
            - risk_level: 整体风险等级
            - position_metrics: 持仓风险指标
            - pnl_metrics: 盈亏风险指标
            - active_alerts: 活跃告警数
            - recommendations: 风险建议列表
    """
    try:
        limits = _get_risk_limits()
        positions = await _get_user_positions(user_id)
        pnl_data = await _get_user_pnl(user_id)
        active_alerts = await _get_active_alerts_count(user_id)

        # 计算持仓指标
        total_position_usdt = 0.0
        largest_position_symbol = None
        largest_position_size = 0.0

        for symbol, position in positions.items():
            position_value = position.get("position_value_usdt", 0.0)
            total_position_usdt += position_value

            if position_value > largest_position_size:
                largest_position_size = position_value
                largest_position_symbol = symbol

        position_utilization = total_position_usdt / limits.max_total_position if limits.max_total_position > 0 else 0
        concentration_ratio = largest_position_size / total_position_usdt if total_position_usdt > 0 else 0

        position_metrics = {
            "total_position_usdt": total_position_usdt,
            "max_position_usdt": limits.max_total_position,
            "position_utilization": position_utilization,
            "largest_position_symbol": largest_position_symbol,
            "largest_position_size": largest_position_size,
            "concentration_ratio": concentration_ratio,
            "open_positions_count": len(positions),
        }

        # 计算盈亏指标
        daily_pnl = pnl_data.get("realized_pnl_today", 0.0)
        initial_equity = pnl_data.get("initial_equity", 0.0)
        current_equity = pnl_data.get("equity", 0.0)
        peak_equity = pnl_data.get("peak_equity", current_equity)

        daily_pnl_pct = daily_pnl / initial_equity if initial_equity > 0 else 0
        drawdown = max(0, peak_equity - current_equity)
        drawdown_pct = drawdown / peak_equity if peak_equity > 0 else 0

        consecutive_losses = pnl_data.get("consecutive_losses", 0)
        total_trades = pnl_data.get("total_trades", 0)
        winning_trades = pnl_data.get("winning_trades", 0)
        win_rate = winning_trades / total_trades if total_trades > 0 else 0

        pnl_metrics = {
            "daily_pnl": daily_pnl,
            "daily_pnl_percentage": daily_pnl_pct,
            "unrealized_pnl": pnl_data.get("unrealized_pnl", 0.0),
            "current_equity": current_equity,
            "peak_equity": peak_equity,
            "max_drawdown": drawdown,
            "max_drawdown_percentage": drawdown_pct,
            "consecutive_losses": consecutive_losses,
            "win_rate": win_rate,
        }

        # 评估总体风险等级
        risk_factors = [
            position_utilization,
            drawdown_pct / limits.max_drawdown_percent if limits.max_drawdown_percent > 0 else 0,
        ]
        if daily_pnl < 0:
            loss_util = abs(daily_pnl) / limits.max_daily_loss if limits.max_daily_loss > 0 else 0
            risk_factors.append(loss_util)

        max_risk_factor = max(risk_factors) if risk_factors else 0
        overall_risk_level = _evaluate_risk_level(max_risk_factor)

        # 生成建议
        recommendations = []
        if position_utilization >= 0.7:
            recommendations.append("持仓使用率较高，建议降低仓位或增加资金")
        if concentration_ratio > 0.5:
            recommendations.append("持仓过于集中，建议分散投资")
        if drawdown_pct >= limits.max_drawdown_percent * 0.7:
            recommendations.append("回撤接近限制，建议减少风险敞口")
        if win_rate < 0.4 and total_trades >= 10:
            recommendations.append("胜率偏低，建议复盘交易策略")
        if consecutive_losses >= 3:
            recommendations.append(f"连续亏损 {consecutive_losses} 次，建议暂停交易")

        return {
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat(),
            "risk_level": overall_risk_level.value,
            "position_metrics": position_metrics,
            "pnl_metrics": pnl_metrics,
            "active_alerts": active_alerts,
            "recommendations": recommendations,
        }

    except Exception as e:
        logger.error(f"获取风险指标错误: {str(e)}", exc_info=True)
        return {
            "user_id": user_id,
            "timestamp": datetime.utcnow().isoformat(),
            "risk_level": RiskAlertLevel.HIGH.value,
            "error": str(e),
        }


@tool
async def calculate_var(
    user_id: str,
    confidence: float = 0.95,
    lookback_days: int = 30
) -> dict:
    """
    计算 VaR 风险价值

    使用历史模拟法计算给定置信度下的风险价值（Value at Risk）。

    Args:
        user_id: 用户ID
        confidence: 置信度，默认 0.95（95%）
        lookback_days: 回溯天数，默认 30 天

    Returns:
        dict: 包含 VaR 计算结果的字典
            - user_id: 用户ID
            - confidence_level: 置信度
            - var_usdt: 风险价值（USDT）
            - var_percentage: 风险价值占总资产比例
            - portfolio_value: 投资组合价值
            - calculation_method: 计算方法
            - lookback_days: 回溯天数
            - message: 说明信息
    """
    try:
        pnl_data = await _get_user_pnl(user_id)
        portfolio_value = pnl_data.get("equity", 0.0)

        if portfolio_value <= 0:
            return {
                "user_id": user_id,
                "confidence_level": confidence,
                "var_usdt": 0.0,
                "var_percentage": 0.0,
                "portfolio_value": portfolio_value,
                "calculation_method": "historical",
                "lookback_days": lookback_days,
                "message": "投资组合价值为零，无法计算 VaR",
            }

        # 获取历史收益率
        returns = await _get_historical_returns(user_id, lookback_days)

        if len(returns) < 5:
            return {
                "user_id": user_id,
                "confidence_level": confidence,
                "var_usdt": 0.0,
                "var_percentage": 0.0,
                "portfolio_value": portfolio_value,
                "calculation_method": "historical",
                "lookback_days": lookback_days,
                "message": f"历史数据不足（仅 {len(returns)} 天），无法准确计算 VaR",
            }

        # 排序收益率（从低到高）
        sorted_returns = sorted(returns)

        # 计算分位数位置
        percentile_index = int(len(sorted_returns) * (1 - confidence))
        percentile_index = max(0, min(percentile_index, len(sorted_returns) - 1))

        # 获取对应分位数的收益率
        var_return = sorted_returns[percentile_index]

        # 如果是正收益，VaR 为 0
        if var_return >= 0:
            return {
                "user_id": user_id,
                "confidence_level": confidence,
                "var_usdt": 0.0,
                "var_percentage": 0.0,
                "portfolio_value": portfolio_value,
                "calculation_method": "historical",
                "lookback_days": lookback_days,
                "message": f"在 {confidence:.0%} 置信度下，历史数据显示无显著亏损风险",
            }

        # 计算 VaR（取绝对值）
        var_pct = abs(var_return)
        var_usdt = portfolio_value * var_pct

        return {
            "user_id": user_id,
            "confidence_level": confidence,
            "var_usdt": round(var_usdt, 2),
            "var_percentage": round(var_pct, 4),
            "portfolio_value": portfolio_value,
            "calculation_method": "historical",
            "lookback_days": lookback_days,
            "message": f"在 {confidence:.0%} 置信度下，一天内最大可能损失为 {var_usdt:.2f} USDT ({var_pct:.2%})",
        }

    except Exception as e:
        logger.error(f"VaR 计算错误: {str(e)}", exc_info=True)
        return {
            "user_id": user_id,
            "confidence_level": confidence,
            "var_usdt": 0.0,
            "var_percentage": 0.0,
            "portfolio_value": 0.0,
            "calculation_method": "historical",
            "lookback_days": lookback_days,
            "message": f"计算错误: {str(e)}",
        }


# 导出工具函数列表
MONITOR_TOOLS = [
    check_daily_loss,
    check_drawdown,
    get_risk_metrics,
    calculate_var,
]
