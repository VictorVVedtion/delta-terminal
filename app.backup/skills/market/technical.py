"""
技术指标计算技能

提供常用技术分析指标的计算功能，支持 AI Agent 进行市场分析。

支持的指标：
- RSI（相对强弱指标）
- MACD（指数平滑异同移动平均线）
- Bollinger Bands（布林带）
- EMA（指数移动平均线）
- Stochastic（随机指标/KDJ）
"""

from typing import Optional
from langchain.tools import tool
import pandas as pd
import numpy as np


def _calculate_ema_series(data: pd.Series, period: int) -> pd.Series:
    """
    内部函数：计算 EMA 序列

    Args:
        data: 价格序列
        period: EMA 周期

    Returns:
        EMA 序列
    """
    return data.ewm(span=period, adjust=False).mean()


def _calculate_sma_series(data: pd.Series, period: int) -> pd.Series:
    """
    内部函数：计算 SMA 序列

    Args:
        data: 价格序列
        period: SMA 周期

    Returns:
        SMA 序列
    """
    return data.rolling(window=period).mean()


@tool
def calculate_rsi(prices: list[float], period: int = 14) -> dict:
    """
    计算 RSI（相对强弱指标）

    RSI 用于衡量价格变动的速度和变化幅度，范围 0-100。
    - RSI > 70: 超买区域，可能出现回调
    - RSI < 30: 超卖区域，可能出现反弹
    - RSI = 50: 多空平衡

    Args:
        prices: 收盘价列表，至少需要 period+1 个数据点
        period: RSI 计算周期，默认 14

    Returns:
        dict: 包含 RSI 值、状态和参数信息
            - value: 当前 RSI 值
            - status: 状态（超买/超卖/中性）
            - period: 使用的周期
            - data_points: 使用的数据点数
    """
    if len(prices) < period + 1:
        return {
            "error": f"数据点不足，需要至少 {period + 1} 个数据点，当前只有 {len(prices)} 个",
            "value": None,
            "status": "insufficient_data",
            "period": period,
            "data_points": len(prices)
        }

    data = pd.Series(prices)
    delta = data.diff()
    gain = (delta.where(delta > 0, 0)).rolling(window=period).mean()
    loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()

    # 避免除零
    rs = gain / loss.replace(0, np.inf)
    rsi = 100 - (100 / (1 + rs))

    current_rsi = float(rsi.iloc[-1])

    # 判断状态
    if np.isnan(current_rsi):
        status = "insufficient_data"
    elif current_rsi > 70:
        status = "overbought"  # 超买
    elif current_rsi < 30:
        status = "oversold"  # 超卖
    else:
        status = "neutral"  # 中性

    return {
        "value": round(current_rsi, 2) if not np.isnan(current_rsi) else None,
        "status": status,
        "period": period,
        "data_points": len(prices),
        "interpretation": {
            "overbought_threshold": 70,
            "oversold_threshold": 30,
            "description": f"RSI {current_rsi:.2f} - {'超买' if status == 'overbought' else '超卖' if status == 'oversold' else '中性'}"
        }
    }


@tool
def calculate_macd(
    prices: list[float],
    fast: int = 12,
    slow: int = 26,
    signal: int = 9
) -> dict:
    """
    计算 MACD（指数平滑异同移动平均线）

    MACD 由三部分组成：
    - MACD 线：快线 EMA - 慢线 EMA
    - 信号线：MACD 线的 EMA
    - 柱状图：MACD 线 - 信号线

    交易信号：
    - 金叉（MACD 上穿信号线）：买入信号
    - 死叉（MACD 下穿信号线）：卖出信号
    - 柱状图由负转正：多头趋势增强
    - 柱状图由正转负：空头趋势增强

    Args:
        prices: 收盘价列表，至少需要 slow+signal 个数据点
        fast: 快线周期，默认 12
        slow: 慢线周期，默认 26
        signal: 信号线周期，默认 9

    Returns:
        dict: 包含 MACD 各组成部分和交易信号
            - macd: MACD 线值
            - signal_line: 信号线值
            - histogram: 柱状图值
            - trend: 趋势方向
            - signal_type: 信号类型
    """
    min_data_points = slow + signal
    if len(prices) < min_data_points:
        return {
            "error": f"数据点不足，需要至少 {min_data_points} 个数据点，当前只有 {len(prices)} 个",
            "macd": None,
            "signal_line": None,
            "histogram": None,
            "trend": "insufficient_data",
            "signal_type": None
        }

    data = pd.Series(prices)

    # 计算 EMA
    ema_fast = _calculate_ema_series(data, fast)
    ema_slow = _calculate_ema_series(data, slow)

    # 计算 MACD 线、信号线、柱状图
    macd_line = ema_fast - ema_slow
    signal_line = _calculate_ema_series(macd_line, signal)
    histogram = macd_line - signal_line

    current_macd = float(macd_line.iloc[-1])
    current_signal = float(signal_line.iloc[-1])
    current_histogram = float(histogram.iloc[-1])

    # 判断趋势和信号
    prev_histogram = float(histogram.iloc[-2]) if len(histogram) > 1 else 0

    # 趋势判断
    if current_macd > 0:
        trend = "bullish"  # 多头
    elif current_macd < 0:
        trend = "bearish"  # 空头
    else:
        trend = "neutral"

    # 信号判断
    signal_type = None
    if prev_histogram < 0 and current_histogram > 0:
        signal_type = "golden_cross"  # 金叉
    elif prev_histogram > 0 and current_histogram < 0:
        signal_type = "death_cross"  # 死叉
    elif current_histogram > 0 and current_histogram > prev_histogram:
        signal_type = "bullish_momentum"  # 多头动能增强
    elif current_histogram < 0 and current_histogram < prev_histogram:
        signal_type = "bearish_momentum"  # 空头动能增强

    return {
        "macd": round(current_macd, 4),
        "signal_line": round(current_signal, 4),
        "histogram": round(current_histogram, 4),
        "trend": trend,
        "signal_type": signal_type,
        "parameters": {
            "fast_period": fast,
            "slow_period": slow,
            "signal_period": signal
        },
        "interpretation": {
            "description": f"MACD {current_macd:.4f}, 信号线 {current_signal:.4f}, "
                          f"柱状图 {current_histogram:.4f} - "
                          f"{'多头' if trend == 'bullish' else '空头' if trend == 'bearish' else '中性'}趋势"
        }
    }


@tool
def calculate_bollinger(
    prices: list[float],
    period: int = 20,
    std_dev: float = 2.0
) -> dict:
    """
    计算布林带（Bollinger Bands）

    布林带由三条线组成：
    - 中轨：SMA（简单移动平均线）
    - 上轨：中轨 + N 倍标准差
    - 下轨：中轨 - N 倍标准差

    用途：
    - 价格触及上轨：可能超买，考虑卖出
    - 价格触及下轨：可能超卖，考虑买入
    - 带宽收窄：波动性降低，可能即将突破
    - 带宽扩张：波动性增加，趋势可能加速

    Args:
        prices: 收盘价列表，至少需要 period 个数据点
        period: 移动平均周期，默认 20
        std_dev: 标准差倍数，默认 2.0

    Returns:
        dict: 包含布林带三条轨道和价格位置
            - upper: 上轨值
            - middle: 中轨值
            - lower: 下轨值
            - bandwidth: 带宽百分比
            - position: 当前价格在带中的位置
    """
    if len(prices) < period:
        return {
            "error": f"数据点不足，需要至少 {period} 个数据点，当前只有 {len(prices)} 个",
            "upper": None,
            "middle": None,
            "lower": None,
            "bandwidth": None,
            "position": None
        }

    data = pd.Series(prices)

    # 计算中轨（SMA）
    middle_band = _calculate_sma_series(data, period)

    # 计算标准差
    std = data.rolling(window=period).std()

    # 计算上下轨
    upper_band = middle_band + (std * std_dev)
    lower_band = middle_band - (std * std_dev)

    current_price = float(data.iloc[-1])
    current_upper = float(upper_band.iloc[-1])
    current_middle = float(middle_band.iloc[-1])
    current_lower = float(lower_band.iloc[-1])

    # 计算带宽（百分比）
    bandwidth = ((current_upper - current_lower) / current_middle) * 100

    # 计算价格在带中的位置（0-100%，0表示在下轨，100表示在上轨）
    band_range = current_upper - current_lower
    if band_range > 0:
        position = ((current_price - current_lower) / band_range) * 100
    else:
        position = 50.0

    # 判断状态
    if position > 100:
        status = "above_upper"  # 突破上轨
    elif position < 0:
        status = "below_lower"  # 突破下轨
    elif position > 80:
        status = "near_upper"  # 接近上轨
    elif position < 20:
        status = "near_lower"  # 接近下轨
    else:
        status = "middle"  # 中间区域

    return {
        "upper": round(current_upper, 4),
        "middle": round(current_middle, 4),
        "lower": round(current_lower, 4),
        "bandwidth": round(bandwidth, 2),
        "position": round(position, 2),
        "status": status,
        "current_price": round(current_price, 4),
        "parameters": {
            "period": period,
            "std_dev": std_dev
        },
        "interpretation": {
            "description": f"价格 {current_price:.4f} 在布林带 {position:.1f}% 位置 - "
                          f"{'突破上轨' if status == 'above_upper' else '突破下轨' if status == 'below_lower' else '接近上轨' if status == 'near_upper' else '接近下轨' if status == 'near_lower' else '中间区域'}"
        }
    }


@tool
def calculate_ema(prices: list[float], period: int = 20) -> float:
    """
    计算 EMA（指数移动平均线）

    EMA 对近期价格赋予更高权重，比 SMA 更敏感于价格变化。
    常用于：
    - 趋势判断：价格在 EMA 上方为上升趋势，下方为下降趋势
    - 支撑/阻力：EMA 常作为动态支撑或阻力位
    - 交叉信号：短期 EMA 与长期 EMA 交叉产生买卖信号

    Args:
        prices: 收盘价列表，至少需要 1 个数据点（但建议 >= period）
        period: EMA 周期，默认 20

    Returns:
        float: 当前 EMA 值
    """
    if len(prices) < 1:
        return float("nan")

    data = pd.Series(prices)
    ema = _calculate_ema_series(data, period)

    return round(float(ema.iloc[-1]), 4)


def _format_stochastic_description(k: float, d: float, status: str, signal: Optional[str]) -> str:
    """格式化随机指标描述"""
    status_text = "超买" if status == "overbought" else "超卖" if status == "oversold" else "中性"
    base = f"%K {k:.2f}, %D {d:.2f} - {status_text}"
    if signal:
        signal_text = "买入" if signal == "bullish_crossover" else "卖出"
        base += f", {signal_text}信号"
    return base


@tool
def calculate_stochastic(
    high: list[float],
    low: list[float],
    close: list[float],
    k_period: int = 14,
    d_period: int = 3
) -> dict:
    """
    计算 Stochastic（随机指标/KDJ）

    随机指标由两条线组成：
    - %K 线：当前收盘价相对于最近 N 天最高最低价范围的位置
    - %D 线：%K 线的移动平均

    交易信号：
    - %K > 80 且 %D > 80：超买区域
    - %K < 20 且 %D < 20：超卖区域
    - %K 上穿 %D：买入信号
    - %K 下穿 %D：卖出信号

    Args:
        high: 最高价列表
        low: 最低价列表
        close: 收盘价列表
        k_period: %K 周期，默认 14
        d_period: %D 周期（%K 的移动平均周期），默认 3

    Returns:
        dict: 包含 %K、%D 值和交易信号
            - k: %K 值
            - d: %D 值
            - status: 状态（超买/超卖/中性）
            - signal: 交易信号
    """
    if len(high) != len(low) or len(low) != len(close):
        return {
            "error": "高/低/收盘价列表长度不一致",
            "k": None,
            "d": None,
            "status": "error",
            "signal": None
        }

    min_data_points = k_period + d_period
    if len(close) < min_data_points:
        return {
            "error": f"数据点不足，需要至少 {min_data_points} 个数据点，当前只有 {len(close)} 个",
            "k": None,
            "d": None,
            "status": "insufficient_data",
            "signal": None
        }

    high_series = pd.Series(high)
    low_series = pd.Series(low)
    close_series = pd.Series(close)

    # 计算 %K
    lowest_low = low_series.rolling(window=k_period).min()
    highest_high = high_series.rolling(window=k_period).max()

    k = 100 * (close_series - lowest_low) / (highest_high - lowest_low)
    d = k.rolling(window=d_period).mean()

    current_k = float(k.iloc[-1])
    current_d = float(d.iloc[-1])
    prev_k = float(k.iloc[-2]) if len(k) > 1 else current_k
    prev_d = float(d.iloc[-2]) if len(d) > 1 else current_d

    # 判断状态
    if current_k > 80 and current_d > 80:
        status = "overbought"  # 超买
    elif current_k < 20 and current_d < 20:
        status = "oversold"  # 超卖
    else:
        status = "neutral"

    # 判断交叉信号
    signal = None
    if prev_k <= prev_d and current_k > current_d:
        signal = "bullish_crossover"  # K 线上穿 D 线，买入信号
    elif prev_k >= prev_d and current_k < current_d:
        signal = "bearish_crossover"  # K 线下穿 D 线，卖出信号

    return {
        "k": round(current_k, 2),
        "d": round(current_d, 2),
        "status": status,
        "signal": signal,
        "parameters": {
            "k_period": k_period,
            "d_period": d_period
        },
        "interpretation": {
            "overbought_threshold": 80,
            "oversold_threshold": 20,
            "description": _format_stochastic_description(current_k, current_d, status, signal)
        }
    }


@tool
def calculate_sma(prices: list[float], period: int = 20) -> float:
    """
    计算 SMA（简单移动平均线）

    SMA 是最基础的移动平均线，对所有价格赋予相等权重。
    常用于：
    - 趋势判断：价格在 SMA 上方为上升趋势，下方为下降趋势
    - 支撑/阻力：SMA 常作为动态支撑或阻力位
    - 长期趋势：200 SMA 常用于判断长期趋势

    Args:
        prices: 收盘价列表，至少需要 period 个数据点
        period: SMA 周期，默认 20

    Returns:
        float: 当前 SMA 值
    """
    if len(prices) < period:
        return float("nan")

    data = pd.Series(prices)
    sma = _calculate_sma_series(data, period)

    return round(float(sma.iloc[-1]), 4)


@tool
def calculate_atr(
    high: list[float],
    low: list[float],
    close: list[float],
    period: int = 14
) -> dict:
    """
    计算 ATR（平均真实波动范围）

    ATR 衡量市场波动性，常用于：
    - 设置止损位：通常使用 1.5-3 倍 ATR
    - 判断波动性：ATR 上升表示波动性增加
    - 仓位管理：波动性大时减少仓位

    Args:
        high: 最高价列表
        low: 最低价列表
        close: 收盘价列表
        period: ATR 周期，默认 14

    Returns:
        dict: 包含 ATR 值和波动性评估
            - value: ATR 值
            - percent: ATR 占价格百分比
            - volatility: 波动性等级
    """
    if len(high) != len(low) or len(low) != len(close):
        return {
            "error": "高/低/收盘价列表长度不一致",
            "value": None,
            "percent": None,
            "volatility": "error"
        }

    if len(close) < period + 1:
        return {
            "error": f"数据点不足，需要至少 {period + 1} 个数据点，当前只有 {len(close)} 个",
            "value": None,
            "percent": None,
            "volatility": "insufficient_data"
        }

    high_series = pd.Series(high)
    low_series = pd.Series(low)
    close_series = pd.Series(close)

    # 计算真实范围 (True Range)
    tr1 = high_series - low_series
    tr2 = (high_series - close_series.shift(1)).abs()
    tr3 = (low_series - close_series.shift(1)).abs()
    tr = pd.concat([tr1, tr2, tr3], axis=1).max(axis=1)

    # 计算 ATR
    atr = tr.rolling(window=period).mean()

    current_atr = float(atr.iloc[-1])
    current_price = float(close_series.iloc[-1])
    atr_percent = (current_atr / current_price) * 100

    # 判断波动性等级
    if atr_percent > 5:
        volatility = "very_high"
    elif atr_percent > 3:
        volatility = "high"
    elif atr_percent > 1.5:
        volatility = "moderate"
    else:
        volatility = "low"

    return {
        "value": round(current_atr, 4),
        "percent": round(atr_percent, 2),
        "volatility": volatility,
        "period": period,
        "interpretation": {
            "description": f"ATR {current_atr:.4f} ({atr_percent:.2f}%) - 波动性{'非常高' if volatility == 'very_high' else '高' if volatility == 'high' else '中等' if volatility == 'moderate' else '低'}"
        }
    }
