"""
策略配置构建器

根据 LLM 收集的参数构建最终的下单配置。

参数来源：
- LLM 追问收集：symbol, side, size, leverage, stop_loss, take_profit 等
- 系统默认：mode, frequency, confidence_threshold 等

输出结构：
- trade_params: LLM 收集的交易参数（用于展示）
- trade_config: 映射到 TradeConfigInput proto 的配置（用于下单）
"""

from dataclasses import dataclass, field
from typing import Any


@dataclass
class TradeParams:
    """
    交易参数（LLM 收集的）

    这是用户通过对话确认的交易意图，包含更丰富的参数。
    """

    symbol: str  # 交易对 (BTC-PERP)
    side: str  # 方向 (long/short)
    size: float  # 仓位大小 (USDT)
    leverage: int  # 杠杆倍数
    stop_loss: float | None = None  # 止损价格
    take_profit: float | None = None  # 止盈价格
    entry_price: float | None = None  # 入场价格（当前市价）
    liquidation_price: float | None = None  # 预估爆仓价

    def to_dict(self) -> dict[str, Any]:
        result = {
            "symbol": self.symbol,
            "side": self.side,
            "size": self.size,
            "leverage": self.leverage,
        }
        if self.stop_loss is not None:
            result["stop_loss"] = self.stop_loss
        if self.take_profit is not None:
            result["take_profit"] = self.take_profit
        if self.entry_price is not None:
            result["entry_price"] = self.entry_price
        if self.liquidation_price is not None:
            result["liquidation_price"] = self.liquidation_price
        return result


@dataclass
class TradeConfig:
    """
    交易配置（对应 TradeConfigInput proto）

    这是传给下单服务的配置，字段固定。
    """

    mode: str = "PAPER"  # LIVE/PAPER
    frequency: str = "1M"  # 执行频率
    leverage: str = "5"  # 杠杆倍数
    max_position_pct: str = "30"  # 最大仓位占比 %
    confidence_threshold: str = "0.7"  # 置信度阈值
    initial_equity: str | None = None  # 初始资金
    trading_pairs: list[str] = field(default_factory=list)  # 交易对列表
    ta_indicators: str = "{}"  # 技术指标 JSON

    def to_dict(self) -> dict[str, Any]:
        result = {
            "mode": self.mode,
            "frequency": self.frequency,
            "leverage": self.leverage,
            "max_position_pct": self.max_position_pct,
            "confidence_threshold": self.confidence_threshold,
            "ta_indicators": self.ta_indicators,
        }
        if self.initial_equity:
            result["initial_equity"] = self.initial_equity
        if self.trading_pairs:
            result["trading_pairs"] = self.trading_pairs
        return result


@dataclass
class StrategyResult:
    """
    策略完结结果

    当 LLM 对话结束（用户确认交易）时返回给前端。
    """

    # 状态
    intent: str  # 意图：paper_trading, create_strategy
    status: str  # 状态：completed
    is_complete: bool = True  # 对话已结束

    # 交易参数（LLM 收集的，展示用）
    trade_params: TradeParams | None = None

    # 下单配置（映射到 proto，下单用）
    trade_config: TradeConfig | None = None

    # 摘要
    summary: str = ""

    def to_dict(self) -> dict[str, Any]:
        result = {
            "intent": self.intent,
            "status": self.status,
            "is_complete": self.is_complete,
            "summary": self.summary,
        }
        if self.trade_params:
            result["trade_params"] = self.trade_params.to_dict()
        if self.trade_config:
            result["trade_config"] = self.trade_config.to_dict()
        return result


class StrategyBuilder:
    """
    策略配置构建器

    从 LLM 收集的参数构建最终的策略结果。
    """

    # 默认配置
    DEFAULT_MODE = "PAPER"
    DEFAULT_LEVERAGE = 5
    DEFAULT_SIZE = 1000
    DEFAULT_FREQUENCY = "1M"
    DEFAULT_MAX_POSITION_PCT = "30"
    DEFAULT_CONFIDENCE = "0.7"

    def build(
        self,
        intent: str,
        collected_params: dict[str, Any],
        market_data: dict[str, Any] | None = None,
    ) -> StrategyResult:
        """
        构建策略结果

        Args:
            intent: 意图类型 (paper_trading, create_strategy)
            collected_params: LLM 收集的参数
            market_data: 市场数据（价格等）
        """
        # 1. 构建交易参数
        trade_params = self._build_trade_params(collected_params, market_data)

        # 2. 构建下单配置
        trade_config = self._build_trade_config(trade_params, collected_params)

        # 3. 构建摘要
        summary = self._build_summary(intent, trade_params)

        return StrategyResult(
            intent=intent,
            status="completed",
            is_complete=True,
            trade_params=trade_params,
            trade_config=trade_config,
            summary=summary,
        )

    def _build_trade_params(
        self,
        params: dict[str, Any],
        market_data: dict[str, Any] | None,
    ) -> TradeParams:
        """从收集的参数构建交易参数"""
        symbol = params.get("symbol") or params.get("trading_pair") or "BTC-PERP"
        side = params.get("side", "long")

        # 处理杠杆格式 "5x" -> 5
        leverage = params.get("leverage", self.DEFAULT_LEVERAGE)
        if isinstance(leverage, str):
            leverage = int(leverage.rstrip("x"))

        # 仓位大小
        size = params.get("size", self.DEFAULT_SIZE)
        if isinstance(size, str):
            size = float(size.replace(",", ""))

        # 市场数据
        entry_price = None
        liquidation_price = None
        if market_data:
            entry_price = market_data.get("price")
            liquidation_price = market_data.get("liquidation_price")

        return TradeParams(
            symbol=symbol,
            side=side,
            size=size,
            leverage=leverage,
            stop_loss=params.get("stop_loss"),
            take_profit=params.get("take_profit"),
            entry_price=entry_price or params.get("entry_price"),
            liquidation_price=liquidation_price or params.get("liquidation_price"),
        )

    def _build_trade_config(
        self,
        trade_params: TradeParams,
        params: dict[str, Any],
    ) -> TradeConfig:
        """构建下单配置（映射到 TradeConfigInput proto）"""
        return TradeConfig(
            mode=params.get("mode", self.DEFAULT_MODE),
            frequency=params.get("frequency", self.DEFAULT_FREQUENCY),
            leverage=str(trade_params.leverage),
            max_position_pct=str(
                params.get("max_position_pct", self.DEFAULT_MAX_POSITION_PCT)
            ),
            confidence_threshold=str(
                params.get("confidence_threshold", self.DEFAULT_CONFIDENCE)
            ),
            initial_equity=str(trade_params.size),
            trading_pairs=[trade_params.symbol],
            ta_indicators=params.get("ta_indicators", "{}"),
        )

    def _build_summary(self, intent: str, params: TradeParams) -> str:
        """构建摘要"""
        side_display = "做多" if params.side == "long" else "做空"
        price_info = f" @ ${params.entry_price:,.2f}" if params.entry_price else ""

        if intent == "paper_trading":
            return f"{params.symbol} {side_display}{price_info} | 仓位 ${params.size:,.0f} | 杠杆 {params.leverage}x | 模拟交易"
        elif intent == "create_strategy":
            return f"{params.symbol} 策略 | 杠杆 {params.leverage}x"
        return f"{params.symbol} {side_display}"
