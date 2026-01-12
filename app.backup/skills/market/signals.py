"""
交易信号生成技能

基于技术指标生成交易信号，支持多策略分析和信号聚合。

支持的功能：
- 趋势检测：分析价格趋势方向和强度
- 交易信号生成：基于不同策略生成买入/卖出信号
- 多信号聚合：综合多个信号源得出最终建议
"""

from typing import Optional
from langchain.tools import tool
import pandas as pd
import numpy as np


def _calculate_ema_internal(data: pd.Series, period: int) -> pd.Series:
    """内部函数：计算 EMA"""
    return data.ewm(span=period, adjust=False).mean()


def _calculate_sma_internal(data: pd.Series, period: int) -> pd.Series:
    """内部函数：计算 SMA"""
    return data.rolling(window=period).mean()


def _calculate_rsi_internal(data: pd.Series, period: int = 14) -> pd.Series:
    """内部函数：计算 RSI"""
    delta = data.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
    rs = gain / loss.replace(0, np.inf)
    return 100 - (100 / (1 + rs))


def _calculate_macd_internal(
    data: pd.Series,
    fast: int = 12,
    slow: int = 26,
    signal: int = 9
) -> tuple[pd.Series, pd.Series, pd.Series]:
    """内部函数：计算 MACD"""
    ema_fast = _calculate_ema_internal(data, fast)
    ema_slow = _calculate_ema_internal(data, slow)
    macd_line = ema_fast - ema_slow
    signal_line = _calculate_ema_internal(macd_line, signal)
    histogram = macd_line - signal_line
    return macd_line, signal_line, histogram


@tool
def detect_trend(prices: list[float], period: int = 20) -> dict:
    """
    检测趋势方向和强度

    使用多种方法综合判断趋势：
    1. 价格与移动平均线的关系
    2. 移动平均线的斜率
    3. 高低点分析

    Args:
        prices: 收盘价列表，至少需要 period*2 个数据点以获得可靠结果
        period: 分析周期，默认 20

    Returns:
        dict: 包含趋势信息
            - direction: 趋势方向 (uptrend/downtrend/sideways)
            - strength: 趋势强度 (strong/moderate/weak)
            - confidence: 置信度 (0-100)
            - support: 近期支撑位
            - resistance: 近期阻力位
    """
    min_data_points = period * 2
    if len(prices) < min_data_points:
        return {
            "error": f"数据点不足，需要至少 {min_data_points} 个数据点以获得可靠结果",
            "direction": "unknown",
            "strength": "unknown",
            "confidence": 0,
            "support": None,
            "resistance": None
        }

    data = pd.Series(prices)
    current_price = float(data.iloc[-1])

    # 计算移动平均线
    sma_short = _calculate_sma_internal(data, period)
    sma_long = _calculate_sma_internal(data, period * 2)
    ema = _calculate_ema_internal(data, period)

    current_sma_short = float(sma_short.iloc[-1])
    current_sma_long = float(sma_long.iloc[-1])
    current_ema = float(ema.iloc[-1])

    # 计算斜率（使用最近 5 个周期）
    slope_period = min(5, len(sma_short) - 1)
    sma_slope = (float(sma_short.iloc[-1]) - float(sma_short.iloc[-slope_period-1])) / slope_period
    sma_slope_pct = (sma_slope / current_sma_short) * 100 if current_sma_short != 0 else 0

    # 趋势判断得分
    trend_score = 0

    # 因素1：价格与 SMA 关系
    if current_price > current_sma_short:
        trend_score += 2
    else:
        trend_score -= 2

    if current_price > current_sma_long:
        trend_score += 1
    else:
        trend_score -= 1

    # 因素2：短期 SMA 与长期 SMA 关系
    if current_sma_short > current_sma_long:
        trend_score += 2
    else:
        trend_score -= 2

    # 因素3：SMA 斜率
    if sma_slope_pct > 0.5:
        trend_score += 2
    elif sma_slope_pct > 0:
        trend_score += 1
    elif sma_slope_pct < -0.5:
        trend_score -= 2
    elif sma_slope_pct < 0:
        trend_score -= 1

    # 因素4：价格与 EMA 关系
    if current_price > current_ema:
        trend_score += 1
    else:
        trend_score -= 1

    # 确定趋势方向
    if trend_score >= 4:
        direction = "uptrend"
    elif trend_score <= -4:
        direction = "downtrend"
    else:
        direction = "sideways"

    # 确定趋势强度
    abs_score = abs(trend_score)
    if abs_score >= 6:
        strength = "strong"
    elif abs_score >= 3:
        strength = "moderate"
    else:
        strength = "weak"

    # 计算置信度 (0-100)
    max_score = 8  # 理论最大得分
    confidence = min(100, int((abs_score / max_score) * 100))

    # 计算支撑和阻力位
    recent_data = data.tail(period)
    support = float(recent_data.min())
    resistance = float(recent_data.max())

    return {
        "direction": direction,
        "strength": strength,
        "confidence": confidence,
        "trend_score": trend_score,
        "support": round(support, 4),
        "resistance": round(resistance, 4),
        "current_price": round(current_price, 4),
        "sma_short": round(current_sma_short, 4),
        "sma_long": round(current_sma_long, 4),
        "sma_slope_pct": round(sma_slope_pct, 4),
        "period": period,
        "interpretation": {
            "description": f"{'上升' if direction == 'uptrend' else '下降' if direction == 'downtrend' else '横盘'}趋势，"
                          f"强度{'强' if strength == 'strong' else '中等' if strength == 'moderate' else '弱'}，"
                          f"置信度 {confidence}%"
        }
    }


@tool
def generate_trading_signal(
    symbol: str,
    prices: list[float],
    volumes: list[float],
    strategy: str = "momentum"
) -> dict:
    """
    生成交易信号

    支持的策略：
    - momentum: 动量策略，基于 RSI 和 MACD
    - trend: 趋势策略，基于移动平均线交叉
    - mean_reversion: 均值回归策略，基于布林带
    - volume: 成交量策略，结合价格和成交量分析

    Args:
        symbol: 交易对符号，如 "BTC/USDT"
        prices: 收盘价列表，至少需要 50 个数据点
        volumes: 成交量列表，长度应与 prices 相同
        strategy: 策略类型，默认 "momentum"

    Returns:
        dict: 交易信号信息
            - signal: 信号 (buy/sell/hold)
            - confidence: 置信度 (0-100)
            - entry_price: 建议入场价格
            - stop_loss: 建议止损价格
            - take_profit: 建议止盈价格
            - reasoning: 信号理由
    """
    if len(prices) != len(volumes):
        return {
            "error": "价格和成交量列表长度不一致",
            "symbol": symbol,
            "signal": "error",
            "confidence": 0
        }

    min_data_points = 50
    if len(prices) < min_data_points:
        return {
            "error": f"数据点不足，需要至少 {min_data_points} 个数据点",
            "symbol": symbol,
            "signal": "insufficient_data",
            "confidence": 0
        }

    data = pd.Series(prices)
    volume_series = pd.Series(volumes)
    current_price = float(data.iloc[-1])

    signal = "hold"
    confidence = 50
    reasons = []

    if strategy == "momentum":
        # 动量策略：RSI + MACD
        rsi = _calculate_rsi_internal(data, 14)
        macd_line, signal_line, histogram = _calculate_macd_internal(data)

        current_rsi = float(rsi.iloc[-1])
        current_histogram = float(histogram.iloc[-1])
        prev_histogram = float(histogram.iloc[-2])

        score = 0

        # RSI 分析
        if current_rsi < 30:
            score += 2
            reasons.append(f"RSI 超卖 ({current_rsi:.1f})")
        elif current_rsi > 70:
            score -= 2
            reasons.append(f"RSI 超买 ({current_rsi:.1f})")
        elif current_rsi < 45:
            score += 1
            reasons.append(f"RSI 偏低 ({current_rsi:.1f})")
        elif current_rsi > 55:
            score -= 1
            reasons.append(f"RSI 偏高 ({current_rsi:.1f})")

        # MACD 分析
        if prev_histogram < 0 and current_histogram > 0:
            score += 2
            reasons.append("MACD 金叉")
        elif prev_histogram > 0 and current_histogram < 0:
            score -= 2
            reasons.append("MACD 死叉")
        elif current_histogram > 0:
            score += 1
            reasons.append("MACD 多头")
        else:
            score -= 1
            reasons.append("MACD 空头")

        if score >= 2:
            signal = "buy"
            confidence = min(90, 50 + score * 10)
        elif score <= -2:
            signal = "sell"
            confidence = min(90, 50 + abs(score) * 10)
        else:
            signal = "hold"
            confidence = 50 - abs(score) * 5

    elif strategy == "trend":
        # 趋势策略：MA 交叉
        ema_short = _calculate_ema_internal(data, 12)
        ema_long = _calculate_ema_internal(data, 26)
        sma_200 = _calculate_sma_internal(data, min(200, len(data) - 1))

        current_ema_short = float(ema_short.iloc[-1])
        current_ema_long = float(ema_long.iloc[-1])
        prev_ema_short = float(ema_short.iloc[-2])
        prev_ema_long = float(ema_long.iloc[-2])
        current_sma_200 = float(sma_200.iloc[-1])

        score = 0

        # 长期趋势
        if current_price > current_sma_200:
            score += 1
            reasons.append("价格在 200 SMA 上方")
        else:
            score -= 1
            reasons.append("价格在 200 SMA 下方")

        # EMA 交叉
        if prev_ema_short <= prev_ema_long and current_ema_short > current_ema_long:
            score += 3
            reasons.append("EMA 金叉")
        elif prev_ema_short >= prev_ema_long and current_ema_short < current_ema_long:
            score -= 3
            reasons.append("EMA 死叉")
        elif current_ema_short > current_ema_long:
            score += 1
            reasons.append("短期 EMA > 长期 EMA")
        else:
            score -= 1
            reasons.append("短期 EMA < 长期 EMA")

        if score >= 2:
            signal = "buy"
            confidence = min(85, 50 + score * 10)
        elif score <= -2:
            signal = "sell"
            confidence = min(85, 50 + abs(score) * 10)
        else:
            signal = "hold"
            confidence = 50

    elif strategy == "mean_reversion":
        # 均值回归策略：布林带
        sma = _calculate_sma_internal(data, 20)
        std = data.rolling(window=20).std()
        upper_band = sma + (std * 2)
        lower_band = sma - (std * 2)

        current_upper = float(upper_band.iloc[-1])
        current_lower = float(lower_band.iloc[-1])
        current_sma = float(sma.iloc[-1])

        # 计算位置百分比
        band_range = current_upper - current_lower
        position = ((current_price - current_lower) / band_range) * 100 if band_range > 0 else 50

        if position < 10:
            signal = "buy"
            confidence = 75
            reasons.append(f"价格接近布林带下轨 ({position:.1f}%)")
        elif position > 90:
            signal = "sell"
            confidence = 75
            reasons.append(f"价格接近布林带上轨 ({position:.1f}%)")
        elif position < 30:
            signal = "buy"
            confidence = 60
            reasons.append(f"价格偏向布林带下轨 ({position:.1f}%)")
        elif position > 70:
            signal = "sell"
            confidence = 60
            reasons.append(f"价格偏向布林带上轨 ({position:.1f}%)")
        else:
            signal = "hold"
            confidence = 50
            reasons.append(f"价格在布林带中间区域 ({position:.1f}%)")

    elif strategy == "volume":
        # 成交量策略
        volume_sma = _calculate_sma_internal(volume_series, 20)
        current_volume = float(volume_series.iloc[-1])
        current_volume_sma = float(volume_sma.iloc[-1])
        volume_ratio = current_volume / current_volume_sma if current_volume_sma > 0 else 1

        # 价格变化
        price_change = (current_price - float(data.iloc[-2])) / float(data.iloc[-2]) * 100

        score = 0

        if volume_ratio > 1.5 and price_change > 0:
            score += 2
            reasons.append(f"放量上涨 (成交量 {volume_ratio:.1f}x)")
        elif volume_ratio > 1.5 and price_change < 0:
            score -= 2
            reasons.append(f"放量下跌 (成交量 {volume_ratio:.1f}x)")
        elif volume_ratio < 0.5 and price_change > 0:
            score -= 1
            reasons.append("缩量上涨，动力不足")
        elif volume_ratio < 0.5 and price_change < 0:
            score += 1
            reasons.append("缩量下跌，卖压减弱")

        if score >= 2:
            signal = "buy"
            confidence = 70
        elif score <= -2:
            signal = "sell"
            confidence = 70
        else:
            signal = "hold"
            confidence = 50

    else:
        return {
            "error": f"不支持的策略类型: {strategy}",
            "symbol": symbol,
            "signal": "error",
            "confidence": 0,
            "supported_strategies": ["momentum", "trend", "mean_reversion", "volume"]
        }

    # 计算止损止盈
    atr_period = 14
    if len(prices) > atr_period:
        high_series = pd.Series(prices)  # 简化：使用收盘价近似
        low_series = pd.Series(prices)
        tr = high_series.diff().abs()
        atr = float(tr.rolling(window=atr_period).mean().iloc[-1])
    else:
        atr = current_price * 0.02  # 默认 2%

    if signal == "buy":
        stop_loss = current_price - (atr * 2)
        take_profit = current_price + (atr * 3)
    elif signal == "sell":
        stop_loss = current_price + (atr * 2)
        take_profit = current_price - (atr * 3)
    else:
        stop_loss = None
        take_profit = None

    return {
        "symbol": symbol,
        "signal": signal,
        "confidence": confidence,
        "strategy": strategy,
        "current_price": round(current_price, 4),
        "entry_price": round(current_price, 4) if signal != "hold" else None,
        "stop_loss": round(stop_loss, 4) if stop_loss else None,
        "take_profit": round(take_profit, 4) if take_profit else None,
        "reasoning": reasons,
        "timestamp": pd.Timestamp.now().isoformat()
    }


@tool
def aggregate_signals(signals: list[dict]) -> dict:
    """
    聚合多个信号源

    将来自不同策略或时间周期的信号进行综合分析，
    根据各信号的置信度加权计算最终建议。

    聚合规则：
    - 信号一致且置信度高：增强信号强度
    - 信号冲突：根据置信度加权决定
    - 全部 hold：维持观望

    Args:
        signals: 信号列表，每个信号应包含 signal 和 confidence 字段

    Returns:
        dict: 聚合后的信号
            - aggregated_signal: 聚合信号 (buy/sell/hold)
            - aggregated_confidence: 聚合置信度
            - signal_count: 信号数量统计
            - consensus: 信号一致性评估
    """
    if not signals:
        return {
            "error": "信号列表为空",
            "aggregated_signal": "hold",
            "aggregated_confidence": 0
        }

    # 统计各类信号
    buy_signals = []
    sell_signals = []
    hold_signals = []

    for sig in signals:
        if not isinstance(sig, dict):
            continue

        signal_type = sig.get("signal", "hold")
        confidence = sig.get("confidence", 50)

        if signal_type == "buy":
            buy_signals.append(confidence)
        elif signal_type == "sell":
            sell_signals.append(confidence)
        else:
            hold_signals.append(confidence)

    total_signals = len(buy_signals) + len(sell_signals) + len(hold_signals)
    if total_signals == 0:
        return {
            "error": "没有有效信号",
            "aggregated_signal": "hold",
            "aggregated_confidence": 0
        }

    # 计算加权得分
    buy_score = sum(buy_signals) / 100 if buy_signals else 0
    sell_score = sum(sell_signals) / 100 if sell_signals else 0
    hold_score = sum(hold_signals) / 100 if hold_signals else 0

    # 计算平均置信度
    buy_avg_confidence = sum(buy_signals) / len(buy_signals) if buy_signals else 0
    sell_avg_confidence = sum(sell_signals) / len(sell_signals) if sell_signals else 0

    # 确定聚合信号
    if buy_score > sell_score and buy_score > hold_score:
        aggregated_signal = "buy"
        # 如果买入信号占多数，置信度提升
        consensus_boost = (len(buy_signals) / total_signals) * 20
        aggregated_confidence = min(95, int(buy_avg_confidence + consensus_boost))
    elif sell_score > buy_score and sell_score > hold_score:
        aggregated_signal = "sell"
        consensus_boost = (len(sell_signals) / total_signals) * 20
        aggregated_confidence = min(95, int(sell_avg_confidence + consensus_boost))
    else:
        aggregated_signal = "hold"
        aggregated_confidence = 50

    # 评估一致性
    max_count = max(len(buy_signals), len(sell_signals), len(hold_signals))
    consensus_ratio = max_count / total_signals

    if consensus_ratio >= 0.8:
        consensus = "strong"  # 强烈一致
    elif consensus_ratio >= 0.6:
        consensus = "moderate"  # 中等一致
    else:
        consensus = "weak"  # 分歧较大

    # 如果信号分歧大，降低置信度
    if consensus == "weak" and aggregated_signal != "hold":
        aggregated_confidence = max(40, aggregated_confidence - 20)

    return {
        "aggregated_signal": aggregated_signal,
        "aggregated_confidence": aggregated_confidence,
        "consensus": consensus,
        "signal_count": {
            "buy": len(buy_signals),
            "sell": len(sell_signals),
            "hold": len(hold_signals),
            "total": total_signals
        },
        "signal_details": {
            "buy_avg_confidence": round(buy_avg_confidence, 1) if buy_signals else None,
            "sell_avg_confidence": round(sell_avg_confidence, 1) if sell_signals else None,
            "buy_score": round(buy_score, 2),
            "sell_score": round(sell_score, 2),
            "hold_score": round(hold_score, 2)
        },
        "interpretation": {
            "description": f"{'买入' if aggregated_signal == 'buy' else '卖出' if aggregated_signal == 'sell' else '观望'}建议，"
                          f"置信度 {aggregated_confidence}%，"
                          f"信号{'高度一致' if consensus == 'strong' else '较为一致' if consensus == 'moderate' else '存在分歧'}"
        }
    }


@tool
def analyze_market_sentiment(
    prices: list[float],
    volumes: list[float],
    period: int = 14
) -> dict:
    """
    分析市场情绪

    综合多个指标判断当前市场情绪：
    - 恐惧与贪婪指数
    - 成交量变化
    - 价格动量
    - 波动性

    Args:
        prices: 收盘价列表
        volumes: 成交量列表
        period: 分析周期，默认 14

    Returns:
        dict: 市场情绪分析结果
            - sentiment: 情绪 (extreme_fear/fear/neutral/greed/extreme_greed)
            - score: 情绪得分 (0-100)
            - components: 各指标贡献
    """
    if len(prices) != len(volumes):
        return {
            "error": "价格和成交量列表长度不一致",
            "sentiment": "error",
            "score": 50
        }

    min_data_points = period * 2
    if len(prices) < min_data_points:
        return {
            "error": f"数据点不足，需要至少 {min_data_points} 个数据点",
            "sentiment": "unknown",
            "score": 50
        }

    data = pd.Series(prices)
    volume_series = pd.Series(volumes)

    components = {}
    scores = []

    # 1. RSI 贡献 (权重 25%)
    rsi = _calculate_rsi_internal(data, period)
    current_rsi = float(rsi.iloc[-1])
    rsi_score = current_rsi  # RSI 本身就是 0-100
    components["rsi"] = {
        "value": round(current_rsi, 2),
        "score": round(rsi_score, 2),
        "weight": 0.25
    }
    scores.append(rsi_score * 0.25)

    # 2. 价格动量 (权重 25%)
    returns = data.pct_change(period)
    current_return = float(returns.iloc[-1]) * 100
    # 将收益率映射到 0-100
    momentum_score = min(100, max(0, 50 + current_return * 5))
    components["momentum"] = {
        "value": round(current_return, 2),
        "score": round(momentum_score, 2),
        "weight": 0.25
    }
    scores.append(momentum_score * 0.25)

    # 3. 成交量变化 (权重 25%)
    volume_sma = _calculate_sma_internal(volume_series, period)
    current_volume = float(volume_series.iloc[-1])
    current_volume_sma = float(volume_sma.iloc[-1])
    volume_ratio = current_volume / current_volume_sma if current_volume_sma > 0 else 1
    # 成交量放大表示贪婪，缩小表示恐惧
    volume_score = min(100, max(0, 50 + (volume_ratio - 1) * 25))
    components["volume"] = {
        "value": round(volume_ratio, 2),
        "score": round(volume_score, 2),
        "weight": 0.25
    }
    scores.append(volume_score * 0.25)

    # 4. 波动性 (权重 25%) - 高波动性通常伴随恐惧
    returns_std = data.pct_change().rolling(window=period).std()
    current_volatility = float(returns_std.iloc[-1]) * 100
    # 波动性越高，恐惧越大
    volatility_score = max(0, min(100, 100 - current_volatility * 50))
    components["volatility"] = {
        "value": round(current_volatility, 2),
        "score": round(volatility_score, 2),
        "weight": 0.25
    }
    scores.append(volatility_score * 0.25)

    # 计算总分
    total_score = sum(scores)

    # 确定情绪
    if total_score <= 20:
        sentiment = "extreme_fear"
    elif total_score <= 40:
        sentiment = "fear"
    elif total_score <= 60:
        sentiment = "neutral"
    elif total_score <= 80:
        sentiment = "greed"
    else:
        sentiment = "extreme_greed"

    return {
        "sentiment": sentiment,
        "score": round(total_score, 2),
        "components": components,
        "period": period,
        "interpretation": {
            "description": f"市场情绪: {'极度恐惧' if sentiment == 'extreme_fear' else '恐惧' if sentiment == 'fear' else '中性' if sentiment == 'neutral' else '贪婪' if sentiment == 'greed' else '极度贪婪'}，"
                          f"得分 {total_score:.0f}/100"
        }
    }
