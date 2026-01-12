"""
策略 Prompt 模板

根据不同策略类型生成最终的策略 Prompt。
这段 Prompt 未来会作为执行 Agent 的 system_prompt。
"""

from typing import Any

# =============================================================================
# 策略 Prompt 模板
# =============================================================================

GRID_STRATEGY_TEMPLATE = """# {symbol} 网格交易策略

## 用户画像
- 风险偏好: {risk_preference}
- 账户资金: ${account_balance:,}

## 交易参数
- 交易对: {symbol}
- 策略类型: 网格交易
- 仓位: ${size:,} ({position_pct}%)
- 杠杆: {leverage}x
- K线级别: {timeframe}

## 执行规则
- 扫描周期: {scan_interval}
- 价格区间: ${price_lower:,.2f} - ${price_upper:,.2f}
- 网格数量: {grid_count}格
- 每格仓位: ${size_per_grid:,.2f}

## 入场条件
- 价格进入区间后开始执行
- 触及下轨买入，触及上轨卖出
- RSI < 30 买入信号加强
- RSI > 70 卖出信号加强

## 风险控制
- 单笔止损: -{stop_loss_pct}%
- 单笔止盈: +{take_profit_pct}%
- 整体止损: -{max_drawdown_pct}%（暂停策略）
- 爆仓价格: ${liquidation_price:,.2f}

## 注意事项
- {leverage}x杠杆下，价格波动{liquidation_distance:.1f}%将触发爆仓
- {market_warning}
"""

RSI_REVERSAL_TEMPLATE = """# {symbol} RSI反转策略

## 用户画像
- 风险偏好: {risk_preference}
- 账户资金: ${account_balance:,}

## 交易参数
- 交易对: {symbol}
- 策略类型: RSI反转
- 仓位: ${size:,} ({position_pct}%)
- 杠杆: {leverage}x
- K线级别: {timeframe}

## 执行规则
- 扫描周期: {scan_interval}
- RSI周期: {rsi_period}
- 超卖阈值: {rsi_oversold} (买入信号)
- 超买阈值: {rsi_overbought} (卖出信号)

## 入场条件
- RSI < {rsi_oversold} 且价格企稳 → 做多
- RSI > {rsi_overbought} 且价格滞涨 → 做空
- 需等待K线收盘确认

## 出场条件
- RSI 回归中性区域 (40-60)
- 达到止盈止损
- 反向信号出现

## 风险控制
- 单笔止损: -{stop_loss_pct}%
- 单笔止盈: +{take_profit_pct}%
- 最大持仓时间: {max_hold_periods}根K线
- 爆仓价格: ${liquidation_price:,.2f}

## 注意事项
- {leverage}x杠杆下，价格波动{liquidation_distance:.1f}%将触发爆仓
- {market_warning}
"""

DCA_STRATEGY_TEMPLATE = """# {symbol} 定投策略

## 用户画像
- 风险偏好: {risk_preference}
- 账户资金: ${account_balance:,}

## 交易参数
- 交易对: {symbol}
- 策略类型: 定投 (DCA)
- 总投入: ${size:,}
- 杠杆: {leverage}x
- K线级别: {timeframe}

## 执行规则
- 定投周期: {dca_interval}
- 单次金额: ${dca_amount:,.2f}
- 定投次数: {dca_count}次

## 入场条件
- 每{dca_interval}自动买入
- 价格下跌{dip_buy_pct}%时加倍买入
- 价格上涨{skip_buy_pct}%时跳过本次

## 加仓规则
- 跌幅 > {dip_buy_pct}%: 买入 2x
- 跌幅 > {dip_buy_pct_2}%: 买入 3x

## 风险控制
- 整体止损: -{max_drawdown_pct}%（暂停定投）
- 爆仓价格: ${liquidation_price:,.2f}

## 注意事项
- {leverage}x杠杆下，价格波动{liquidation_distance:.1f}%将触发爆仓
- {market_warning}
"""

TREND_FOLLOWING_TEMPLATE = """# {symbol} 趋势跟踪策略

## 用户画像
- 风险偏好: {risk_preference}
- 账户资金: ${account_balance:,}

## 交易参数
- 交易对: {symbol}
- 策略类型: 趋势跟踪
- 仓位: ${size:,} ({position_pct}%)
- 杠杆: {leverage}x
- K线级别: {timeframe}
- 方向: {direction}

## 执行规则
- 扫描周期: {scan_interval}
- 快线周期: MA{ma_fast}
- 慢线周期: MA{ma_slow}

## 入场条件 (做多)
- MA{ma_fast} 上穿 MA{ma_slow}
- 价格站上 MA{ma_slow}
- 成交量放大确认

## 入场条件 (做空)
- MA{ma_fast} 下穿 MA{ma_slow}
- 价格跌破 MA{ma_slow}
- 成交量放大确认

## 出场条件
- 反向金叉/死叉
- 达到止盈止损
- 价格跌破/突破均线

## 风险控制
- 单笔止损: -{stop_loss_pct}%
- 单笔止盈: +{take_profit_pct}%
- 移动止损: {trailing_stop_pct}%
- 爆仓价格: ${liquidation_price:,.2f}

## 注意事项
- {leverage}x杠杆下，价格波动{liquidation_distance:.1f}%将触发爆仓
- {market_warning}
"""

# 模板映射
STRATEGY_TEMPLATES = {
    "grid": GRID_STRATEGY_TEMPLATE,
    "rsi_reversal": RSI_REVERSAL_TEMPLATE,
    "dca": DCA_STRATEGY_TEMPLATE,
    "trend_following": TREND_FOLLOWING_TEMPLATE,
}

# =============================================================================
# 默认参数
# =============================================================================

DEFAULT_PARAMS = {
    "grid": {
        "grid_count": 10,
        "stop_loss_pct": 5,
        "take_profit_pct": 10,
        "max_drawdown_pct": 15,
    },
    "rsi_reversal": {
        "rsi_period": 14,
        "rsi_oversold": 30,
        "rsi_overbought": 70,
        "stop_loss_pct": 3,
        "take_profit_pct": 5,
        "max_hold_periods": 20,
    },
    "dca": {
        "dca_count": 10,
        "dip_buy_pct": 5,
        "dip_buy_pct_2": 10,
        "skip_buy_pct": 3,
        "max_drawdown_pct": 20,
    },
    "trend_following": {
        "ma_fast": 7,
        "ma_slow": 25,
        "stop_loss_pct": 5,
        "take_profit_pct": 15,
        "trailing_stop_pct": 3,
    },
}

# 风险偏好映射
RISK_PREFERENCE_DISPLAY = {
    "conservative": "保守型",
    "balanced": "平衡型",
    "aggressive": "激进型",
}

# 扫描周期显示
SCAN_INTERVAL_DISPLAY = {
    "1m": "每分钟",
    "5m": "每5分钟",
    "15m": "每15分钟",
    "1h": "每小时",
}

# K线级别显示
TIMEFRAME_DISPLAY = {
    "1m": "1分钟",
    "5m": "5分钟",
    "15m": "15分钟",
    "1h": "1小时",
    "4h": "4小时",
    "1d": "日线",
}

# 方向显示
DIRECTION_DISPLAY = {
    "long": "做多",
    "short": "做空",
    "both": "双向",
}


# =============================================================================
# 策略 Prompt 生成器
# =============================================================================


class StrategyPromptGenerator:
    """策略 Prompt 生成器"""

    def __init__(self, account_balance: float = 10000):
        self.account_balance = account_balance

    def generate(self, strategy_type: str, params: dict[str, Any]) -> str:
        """
        根据策略类型和参数生成策略 Prompt

        Args:
            strategy_type: 策略类型 (grid/rsi_reversal/dca/trend_following)
            params: 用户配置的参数

        Returns:
            生成的策略 Prompt 文本
        """
        template = STRATEGY_TEMPLATES.get(strategy_type)
        if not template:
            raise ValueError(f"未知策略类型: {strategy_type}")

        # 合并默认参数和用户参数
        default = DEFAULT_PARAMS.get(strategy_type, {})
        merged = {**default, **params}

        # 添加通用参数
        merged["account_balance"] = self.account_balance
        merged["risk_preference"] = RISK_PREFERENCE_DISPLAY.get(
            merged.get("risk_preference", "balanced"), "平衡型"
        )

        # 计算衍生参数
        merged = self._calculate_derived_params(strategy_type, merged)

        # 格式化显示
        merged = self._format_display_params(merged)

        # 填充模板
        try:
            return template.format(**merged)
        except KeyError as e:
            raise ValueError(f"缺少参数: {e}")

    def _calculate_derived_params(
        self, strategy_type: str, params: dict[str, Any]
    ) -> dict[str, Any]:
        """计算衍生参数"""
        size = params.get("size", 1000)
        leverage = params.get("leverage", 5)
        price = params.get("price", 95000)

        # 仓位百分比
        params["position_pct"] = round(size / self.account_balance * 100)

        # 爆仓价格和距离
        if params.get("direction", "long") == "short":
            params["liquidation_price"] = price * (1 + 1 / leverage - 0.005)
            params["liquidation_distance"] = (
                (params["liquidation_price"] - price) / price * 100
            )
        else:
            params["liquidation_price"] = price * (1 - 1 / leverage + 0.005)
            params["liquidation_distance"] = (
                (price - params["liquidation_price"]) / price * 100
            )

        # 网格策略特有
        if strategy_type == "grid":
            grid_count = params.get("grid_count", 10)
            params["size_per_grid"] = size / grid_count
            # 默认价格区间 ±10%
            params.setdefault("price_lower", price * 0.9)
            params.setdefault("price_upper", price * 1.1)

        # 定投策略特有
        if strategy_type == "dca":
            dca_count = params.get("dca_count", 10)
            params["dca_amount"] = size / dca_count
            params.setdefault("dca_interval", params.get("scan_interval", "1d"))

        # 市场警告
        params["market_warning"] = params.get("market_warning", "请注意市场风险")

        return params

    def _format_display_params(self, params: dict[str, Any]) -> dict[str, Any]:
        """格式化显示参数"""
        # 扫描周期
        scan_interval = params.get("scan_interval", "5m")
        params["scan_interval"] = SCAN_INTERVAL_DISPLAY.get(scan_interval, scan_interval)

        # K线级别
        timeframe = params.get("timeframe", "15m")
        params["timeframe"] = TIMEFRAME_DISPLAY.get(timeframe, timeframe)

        # 方向
        direction = params.get("direction", "long")
        params["direction"] = DIRECTION_DISPLAY.get(direction, direction)

        return params


# =============================================================================
# 便捷函数
# =============================================================================


def generate_strategy_prompt(
    strategy_type: str,
    params: dict[str, Any],
    account_balance: float = 10000,
) -> str:
    """
    生成策略 Prompt

    Args:
        strategy_type: 策略类型
        params: 用户配置参数，包括:
            - symbol: 交易对
            - size: 仓位大小
            - leverage: 杠杆倍数
            - timeframe: K线级别
            - scan_interval: 扫描周期
            - risk_preference: 风险偏好
            - price: 当前价格
            - direction: 方向 (趋势跟踪用)

    Returns:
        策略 Prompt 文本
    """
    generator = StrategyPromptGenerator(account_balance)
    return generator.generate(strategy_type, params)
