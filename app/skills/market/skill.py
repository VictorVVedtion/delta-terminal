"""
市场数据 Skill

提供 Hyperliquid 市场价格、技术指标、订单簿等数据获取能力。
工具返回数据 + 分析结论，LLM 无需理解分析规则。
"""

from typing import Any, Callable

from langchain_core.tools import tool

from app.core.logging import logger
from app.skills.base import BaseSkill
from app.skills.registry import register_skill


class HyperliquidClient:
    """Hyperliquid 市场数据客户端"""

    def __init__(self, testnet: bool = False):
        from hyperliquid.info import Info
        from hyperliquid.utils import constants

        base_url = constants.TESTNET_API_URL if testnet else constants.MAINNET_API_URL
        self._info = Info(base_url, skip_ws=True)
        self._asset_cache: dict[str, dict] | None = None

    def _get_asset_data(self) -> tuple[list[dict], list[dict]]:
        """获取并缓存资产元数据"""
        meta = self._info.meta_and_asset_ctxs()
        return meta[0]["universe"], meta[1]

    def _find_asset_index(self, symbol: str) -> int | None:
        """查找资产索引"""
        universe, _ = self._get_asset_data()
        coin = symbol.replace("-PERP", "")
        for i, info in enumerate(universe):
            if info["name"] == coin:
                return i
        return None

    def get_price(self, symbol: str) -> dict[str, Any]:
        """获取市场价格"""
        idx = self._find_asset_index(symbol)

        if idx is None:
            return {"error": f"Symbol {symbol} not found"}

        universe, asset_ctxs = self._get_asset_data()
        ctx = asset_ctxs[idx]

        mid_px = float(ctx["midPx"])
        prev_day_px = float(ctx["prevDayPx"])
        change_24h = ((mid_px - prev_day_px) / prev_day_px * 100) if prev_day_px else 0

        return {
            "symbol": symbol,
            "price": mid_px,
            "mark_price": float(ctx["markPx"]),
            "oracle_price": float(ctx["oraclePx"]),
            "change_24h": round(change_24h, 2),
            "volume_24h": float(ctx["dayNtlVlm"]),
            "open_interest": float(ctx["openInterest"]),
            "max_leverage": universe[idx]["maxLeverage"],
        }

    def get_funding_rate(self, symbol: str) -> dict[str, Any]:
        """获取资金费率"""
        idx = self._find_asset_index(symbol)

        if idx is None:
            return {"error": f"Symbol {symbol} not found"}

        _, asset_ctxs = self._get_asset_data()
        ctx = asset_ctxs[idx]

        rate = float(ctx["funding"])
        premium = float(ctx["premium"])

        return {
            "symbol": symbol,
            "rate": rate,
            "rate_8h": rate * 8,  # 年化到 8 小时
            "premium": premium,
            "annualized": rate * 24 * 365,
        }

    def get_orderbook(self, symbol: str, depth: int = 5) -> dict[str, Any]:
        """获取订单簿"""
        coin = symbol.replace("-PERP", "")
        l2 = self._info.l2_snapshot(coin)

        bids = [
            {"price": float(b["px"]), "size": float(b["sz"]), "orders": b["n"]}
            for b in l2["levels"][0][:depth]
        ]
        asks = [
            {"price": float(a["px"]), "size": float(a["sz"]), "orders": a["n"]}
            for a in l2["levels"][1][:depth]
        ]

        return {"symbol": symbol, "bids": bids, "asks": asks}

    def get_available_symbols(self) -> list[dict[str, Any]]:
        """获取可交易币对列表"""
        universe, asset_ctxs = self._get_asset_data()

        symbols = []
        for i, info in enumerate(universe):
            ctx = asset_ctxs[i]
            symbols.append(
                {
                    "symbol": f"{info['name']}-PERP",
                    "name": info["name"],
                    "max_leverage": info["maxLeverage"],
                    "sz_decimals": info["szDecimals"],
                    "volume_24h": float(ctx["dayNtlVlm"]),
                }
            )

        # 按交易量排序
        symbols.sort(key=lambda x: x["volume_24h"], reverse=True)
        return symbols[:20]  # 返回前 20 个


# =============================================================================
# 市场分析器 - 将原始数据转换为分析结论
# =============================================================================


class MarketAnalyzer:
    """市场数据分析器"""

    # 账户资金（固定值）
    ACCOUNT_BALANCE = 10000

    @staticmethod
    def analyze_trend(change_24h: float) -> dict[str, str]:
        """分析趋势"""
        if change_24h > 5:
            trend = "strong_bullish"
            trend_zh = "强势上涨"
        elif change_24h > 2:
            trend = "bullish"
            trend_zh = "上涨"
        elif change_24h > 0:
            trend = "slightly_bullish"
            trend_zh = "小幅上涨"
        elif change_24h > -2:
            trend = "slightly_bearish"
            trend_zh = "小幅下跌"
        elif change_24h > -5:
            trend = "bearish"
            trend_zh = "下跌"
        else:
            trend = "strong_bearish"
            trend_zh = "强势下跌"

        return {"trend": trend, "trend_zh": trend_zh}

    @staticmethod
    def analyze_funding(rate: float) -> dict[str, str]:
        """分析资金费率"""
        # rate 是每小时费率，转换为百分比
        rate_pct = rate * 100

        if rate_pct > 0.01:  # > 0.01%/h ≈ 0.08%/8h
            sentiment = "long_crowded"
            sentiment_zh = "多头拥挤"
        elif rate_pct < -0.01:
            sentiment = "short_crowded"
            sentiment_zh = "空头拥挤"
        else:
            sentiment = "neutral"
            sentiment_zh = "中性"

        return {"funding_sentiment": sentiment, "funding_sentiment_zh": sentiment_zh}

    @staticmethod
    def analyze_volatility(change_24h: float) -> dict[str, str]:
        """分析波动性"""
        abs_change = abs(change_24h)

        if abs_change > 10:
            volatility = "extreme"
            volatility_zh = "极端波动"
        elif abs_change > 5:
            volatility = "high"
            volatility_zh = "高波动"
        elif abs_change > 2:
            volatility = "medium"
            volatility_zh = "中等波动"
        else:
            volatility = "low"
            volatility_zh = "低波动"

        return {"volatility": volatility, "volatility_zh": volatility_zh}

    @classmethod
    def calculate_trading_suggestion(
        cls,
        price: float,
        change_24h: float,
        trend: str,
        funding_sentiment: str,
    ) -> dict[str, Any]:
        """
        根据市场状况计算交易建议

        基于杠杆建议逻辑：
        - 强趋势 (>5%): 3-5x, 20-30%
        - 中等趋势 (2-5%): 5-10x, 15-25%
        - 震荡 (<2%): 10-15x, 10-20%
        - 高波动 + 资金费率异常: 2-3x, 10-15%
        """
        abs_change = abs(change_24h)

        # 1. 确定方向
        if trend in ("strong_bullish", "bullish", "slightly_bullish"):
            direction = "long"
            direction_zh = "做多"
        elif trend in ("strong_bearish", "bearish", "slightly_bearish"):
            direction = "short"
            direction_zh = "做空"
        else:
            direction = "long"  # 默认做多
            direction_zh = "做多"

        # 2. 根据市场状态确定杠杆和仓位
        is_funding_abnormal = funding_sentiment in ("long_crowded", "short_crowded")

        if is_funding_abnormal and abs_change > 5:
            # 高波动 + 资金费率异常
            leverage = 3
            position_pct = 12
        elif abs_change > 5:
            # 强趋势
            leverage = 5
            position_pct = 25
        elif abs_change > 2:
            # 中等趋势
            leverage = 7
            position_pct = 20
        else:
            # 震荡
            leverage = 10
            position_pct = 15

        # 3. 计算仓位金额
        position_size = int(cls.ACCOUNT_BALANCE * position_pct / 100)

        # 4. 计算爆仓价格（维持保证金 0.5%）
        maintenance_margin = 0.005
        if direction == "long":
            liquidation_price = price * (1 - (1 / leverage) + maintenance_margin)
            liquidation_distance = (price - liquidation_price) / price * 100
        else:
            liquidation_price = price * (1 + (1 / leverage) - maintenance_margin)
            liquidation_distance = (liquidation_price - price) / price * 100

        # 5. 风险等级
        if leverage <= 5:
            risk_level = "low"
            risk_level_zh = "低风险"
        elif leverage <= 10:
            risk_level = "medium"
            risk_level_zh = "中等风险"
        elif leverage <= 20:
            risk_level = "high"
            risk_level_zh = "高风险"
        else:
            risk_level = "extreme"
            risk_level_zh = "极高风险"

        # 6. 风险提示
        risk_warning = f"{leverage}x 杠杆下，价格波动 {liquidation_distance:.1f}% 将触发爆仓"
        if is_funding_abnormal:
            if funding_sentiment == "long_crowded" and direction == "long":
                risk_warning += "。多头拥挤，注意回调风险"
            elif funding_sentiment == "short_crowded" and direction == "short":
                risk_warning += "。空头拥挤，注意轧空风险"

        return {
            "direction": direction,
            "direction_zh": direction_zh,
            "leverage": leverage,
            "position_size": position_size,
            "position_pct": position_pct,
            "liquidation_price": round(liquidation_price, 2),
            "liquidation_distance_pct": round(liquidation_distance, 2),
            "risk_level": risk_level,
            "risk_level_zh": risk_level_zh,
            "risk_warning": risk_warning,
        }

    @staticmethod
    def suggest_strategy(trend: str, funding_sentiment: str) -> dict[str, Any]:
        """根据市场状况建议策略类型"""
        suggestions = []

        # 根据趋势建议
        if trend in ("strong_bullish", "bullish"):
            suggestions.append({"type": "trend_following", "direction": "long", "reason": "顺势做多"})
        elif trend in ("strong_bearish", "bearish"):
            suggestions.append({"type": "trend_following", "direction": "short", "reason": "顺势做空"})
        else:
            suggestions.append({"type": "grid", "reason": "震荡行情适合网格策略"})

        # 根据资金费率调整
        if funding_sentiment == "long_crowded":
            suggestions.append({"type": "caution", "reason": "多头拥挤，注意回调风险"})
        elif funding_sentiment == "short_crowded":
            suggestions.append({"type": "caution", "reason": "空头拥挤，注意轧空风险"})

        return {"suggestions": suggestions}


@register_skill
class MarketDataSkill(BaseSkill):
    """
    市场数据 Skill

    提供 Hyperliquid 市场价格、资金费率、订单簿等数据。
    工具返回数据 + 分析结论，LLM 无需理解分析规则。

    Example:
        skill = MarketDataSkill()
        tools = skill.get_tools()
    """

    name = "market_data"
    description = "Hyperliquid 市场数据获取（价格、资金费率、订单簿）"

    def __init__(self, client: HyperliquidClient | None = None, testnet: bool = False):
        self._client = client or HyperliquidClient(testnet=testnet)
        self._analyzer = MarketAnalyzer()

    def get_tools(self) -> list[Callable]:
        """获取所有市场数据工具"""
        return [
            self._make_get_market_analysis_tool(),
            self._make_get_orderbook_tool(),
            self._make_get_symbols_tool(),
        ]

    def _make_get_market_analysis_tool(self) -> Callable:
        """创建市场分析工具（合并价格+资金费率+分析+交易建议）"""
        client = self._client
        analyzer = self._analyzer

        @tool
        def get_market_analysis(symbol: str) -> dict[str, Any]:
            """
            获取市场数据、分析结论和交易建议

            Args:
                symbol: 交易对，如 "BTC-PERP", "ETH-PERP"

            Returns:
                包含市场数据、分析和交易建议的字典：
                - market: 价格、涨跌、交易量、资金费率等
                - analysis: 趋势、资金费率情绪、波动性分析
                - trading_suggestion: 推荐方向、杠杆、仓位、爆仓价、风险等级
                - suggestions: 策略类型建议
            """
            logger.info(f"获取 {symbol} 市场分析")

            # 1. 获取价格数据
            price_data = client.get_price(symbol)
            if "error" in price_data:
                return price_data

            # 2. 获取资金费率
            funding_data = client.get_funding_rate(symbol)

            # 3. 分析趋势
            price = price_data["price"]
            change_24h = price_data["change_24h"]
            funding_rate = funding_data.get("rate", 0)

            trend_analysis = analyzer.analyze_trend(change_24h)
            funding_analysis = analyzer.analyze_funding(funding_rate)
            volatility_analysis = analyzer.analyze_volatility(change_24h)

            # 4. 计算交易建议（杠杆、仓位、爆仓价）
            trading_suggestion = analyzer.calculate_trading_suggestion(
                price=price,
                change_24h=change_24h,
                trend=trend_analysis["trend"],
                funding_sentiment=funding_analysis["funding_sentiment"],
            )

            # 5. 策略类型建议
            strategy_suggestions = analyzer.suggest_strategy(
                trend_analysis["trend"],
                funding_analysis["funding_sentiment"],
            )

            return {
                "market": {
                    "symbol": symbol,
                    "price": price,
                    "change_24h": change_24h,
                    "volume_24h": price_data["volume_24h"],
                    "open_interest": price_data["open_interest"],
                    "max_leverage": price_data["max_leverage"],
                    "funding_rate": funding_rate,
                    "funding_rate_pct": round(funding_rate * 100, 4),
                },
                "analysis": {
                    **trend_analysis,
                    **funding_analysis,
                    **volatility_analysis,
                },
                "trading_suggestion": trading_suggestion,
                **strategy_suggestions,
            }

        return get_market_analysis

    def _make_get_orderbook_tool(self) -> Callable:
        client = self._client

        @tool
        def get_orderbook(symbol: str, depth: int = 5) -> dict[str, Any]:
            """
            获取订单簿

            Args:
                symbol: 交易对
                depth: 深度，默认 5 档

            Returns:
                包含 bids 和 asks 的字典
            """
            logger.info(f"获取 {symbol} 订单簿")
            return client.get_orderbook(symbol, depth)

        return get_orderbook

    def _make_get_symbols_tool(self) -> Callable:
        client = self._client

        @tool
        def get_available_symbols() -> list[dict[str, Any]]:
            """
            获取 Hyperliquid 可交易币对列表（按交易量排序，前20个）

            Returns:
                币对列表，包含 symbol, max_leverage, volume_24h
            """
            return client.get_available_symbols()

        return get_available_symbols
