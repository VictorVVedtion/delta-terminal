"""
市场数据技能类

MarketDataSkill 整合技术指标计算和交易信号生成功能，
为 AI Agent 提供完整的市场分析能力。

功能模块：
- 技术指标：RSI, MACD, Bollinger Bands, EMA, Stochastic, SMA, ATR
- 交易信号：趋势检测、信号生成、多信号聚合、情绪分析
"""

from typing import Callable, List

from app.skills.base import BaseSkill, register_skill


@register_skill
class MarketDataSkill(BaseSkill):
    """
    市场数据分析技能

    提供全面的市场数据分析和技术指标计算功能，
    支持 AI Agent 进行智能交易决策。

    工具列表：
    - calculate_rsi: 计算 RSI 指标
    - calculate_macd: 计算 MACD 指标
    - calculate_bollinger: 计算布林带
    - calculate_ema: 计算指数移动平均线
    - calculate_sma: 计算简单移动平均线
    - calculate_stochastic: 计算随机指标
    - calculate_atr: 计算平均真实波动范围
    - detect_trend: 检测趋势方向和强度
    - generate_trading_signal: 生成交易信号
    - aggregate_signals: 聚合多个信号源
    - analyze_market_sentiment: 分析市场情绪

    使用示例：

        from app.skills import SkillRegistry

        # 获取技能实例
        skill = SkillRegistry.get("market_data")

        # 获取所有工具
        tools = skill.get_tools()

        # 或者直接使用工具
        from app.skills.market.technical import calculate_rsi
        result = calculate_rsi.invoke({"prices": prices, "period": 14})
    """

    name = "market_data"
    description = "市场数据分析和技术指标计算，支持趋势分析、信号生成和多策略聚合"
    version = "1.0.0"

    def get_tools(self) -> List[Callable]:
        """
        返回该技能提供的所有工具函数

        Returns:
            List[Callable]: 包含所有技术指标和信号生成工具的列表
        """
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

        return [
            # 技术指标
            calculate_rsi,
            calculate_macd,
            calculate_bollinger,
            calculate_ema,
            calculate_sma,
            calculate_stochastic,
            calculate_atr,
            # 信号生成
            detect_trend,
            generate_trading_signal,
            aggregate_signals,
            analyze_market_sentiment,
        ]

    def initialize(self) -> None:
        """
        技能初始化

        可用于加载配置、预热缓存等操作
        """
        # 未来可添加初始化逻辑，如：
        # - 加载技术指标参数配置
        # - 初始化数据缓存
        # - 连接市场数据服务
        pass

    def cleanup(self) -> None:
        """
        技能清理

        可用于释放资源、关闭连接等操作
        """
        # 未来可添加清理逻辑，如：
        # - 清空缓存
        # - 关闭数据连接
        pass


# 为了便于直接导入，也导出技能类
__all__ = ["MarketDataSkill"]
