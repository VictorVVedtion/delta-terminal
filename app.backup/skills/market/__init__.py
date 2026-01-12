"""
市场数据技能包

提供市场数据分析、技术指标计算和交易信号生成等相关功能。

包含的模块：
- technical: 技术指标计算（RSI, MACD, Bollinger, EMA, SMA, Stochastic, ATR）
- signals: 交易信号生成（趋势检测、信号生成、聚合、情绪分析）
- skill: MarketDataSkill 技能类

使用示例：

    # 方式1：通过 SkillRegistry 获取技能实例
    from app.skills import SkillRegistry

    skill = SkillRegistry.get("market_data")
    tools = skill.get_tools()

    # 方式2：直接导入技能类
    from app.skills.market import MarketDataSkill

    skill = MarketDataSkill()
    tools = skill.get_tools()

    # 方式3：直接使用工具函数（LangChain tools）
    from app.skills.market.technical import calculate_rsi, calculate_macd
    from app.skills.market.signals import generate_trading_signal

    # 使用 LangChain tool
    result = calculate_rsi.invoke({"prices": [100, 101, 102, ...], "period": 14})

    # 生成交易信号
    signal = generate_trading_signal.invoke({
        "symbol": "BTC/USDT",
        "prices": prices,
        "volumes": volumes,
        "strategy": "momentum"
    })
"""

from typing import List

# 导入技能类
from app.skills.market.skill import MarketDataSkill

# 导入技术指标工具
from app.skills.market.technical import (
    calculate_rsi,
    calculate_macd,
    calculate_bollinger,
    calculate_ema,
    calculate_sma,
    calculate_stochastic,
    calculate_atr,
)

# 导入信号生成工具
from app.skills.market.signals import (
    detect_trend,
    generate_trading_signal,
    aggregate_signals,
    analyze_market_sentiment,
)

__all__: List[str] = [
    # 技能类
    "MarketDataSkill",
    # 技术指标工具
    "calculate_rsi",
    "calculate_macd",
    "calculate_bollinger",
    "calculate_ema",
    "calculate_sma",
    "calculate_stochastic",
    "calculate_atr",
    # 信号生成工具
    "detect_trend",
    "generate_trading_signal",
    "aggregate_signals",
    "analyze_market_sentiment",
]

__version__ = "1.0.0"
