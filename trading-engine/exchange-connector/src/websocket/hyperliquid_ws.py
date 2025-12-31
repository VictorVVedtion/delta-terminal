"""Hyperliquid WebSocket 实现

Hyperliquid WebSocket API 支持以下订阅类型：
- userEvents: 用户事件 (成交、资金费等)
- l2Book: 订单簿深度
- trades: 成交数据
- candle: K线数据
- webData2: 账户状态实时更新 (仓位、余额)
"""
import logging
from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

from .base import BaseWebSocket

logger = logging.getLogger(__name__)


class HyperliquidWebSocket(BaseWebSocket):
    """Hyperliquid WebSocket 连接

    专门用于永续合约账户与仓位的实时更新
    """

    # WebSocket 端点
    MAINNET_WS = "wss://api.hyperliquid.xyz/ws"
    TESTNET_WS = "wss://api.hyperliquid-testnet.xyz/ws"

    def __init__(
        self,
        testnet: bool = False,
        wallet_address: Optional[str] = None,
        ping_interval: int = 30,
        ping_timeout: int = 10,
        max_reconnect_attempts: int = 10,
    ):
        """
        初始化 Hyperliquid WebSocket

        Args:
            testnet: 是否使用测试网
            wallet_address: 钱包地址 (用于订阅用户数据)
            ping_interval: 心跳间隔
            ping_timeout: 心跳超时
            max_reconnect_attempts: 最大重连次数
        """
        url = self.TESTNET_WS if testnet else self.MAINNET_WS

        super().__init__(
            exchange_id="hyperliquid",
            url=url,
            ping_interval=ping_interval,
            ping_timeout=ping_timeout,
            max_reconnect_attempts=max_reconnect_attempts,
        )

        self.wallet_address = wallet_address
        self.testnet = testnet
        self.subscription_id = 1

    async def _build_subscribe_message(self, channel: str, symbol: str) -> Dict[str, Any]:
        """
        构建订阅消息

        Args:
            channel: 频道名称 (webData2, l2Book, trades, candle, userEvents)
            symbol: 交易对或钱包地址

        Returns:
            订阅消息
        """
        subscription = self._build_subscription(channel, symbol)

        message = {
            "method": "subscribe",
            "subscription": subscription,
        }

        self.subscription_id += 1
        return message

    async def _build_unsubscribe_message(self, channel: str, symbol: str) -> Dict[str, Any]:
        """
        构建取消订阅消息

        Args:
            channel: 频道名称
            symbol: 交易对

        Returns:
            取消订阅消息
        """
        subscription = self._build_subscription(channel, symbol)

        message = {
            "method": "unsubscribe",
            "subscription": subscription,
        }

        return message

    def _build_subscription(self, channel: str, symbol: str) -> Dict[str, Any]:
        """
        构建订阅对象

        Args:
            channel: 频道名称
            symbol: 交易对或钱包地址

        Returns:
            订阅对象
        """
        # webData2: 账户数据 (仓位、余额、保证金)
        if channel == "webData2":
            return {
                "type": "webData2",
                "user": symbol,  # symbol 这里是钱包地址
            }

        # userEvents: 用户事件 (成交、资金费、清算)
        if channel == "userEvents":
            return {
                "type": "userEvents",
                "user": symbol,  # symbol 这里是钱包地址
            }

        # l2Book: 订单簿深度
        if channel == "l2Book":
            return {
                "type": "l2Book",
                "coin": symbol.upper(),
            }

        # trades: 成交数据
        if channel == "trades":
            return {
                "type": "trades",
                "coin": symbol.upper(),
            }

        # candle: K线数据 (格式: candle_1m, candle_15m, candle_1h, candle_4h, candle_1d)
        if channel.startswith("candle"):
            parts = channel.split("_")
            interval = parts[1] if len(parts) > 1 else "1h"
            return {
                "type": "candle",
                "coin": symbol.upper(),
                "interval": interval,
            }

        # 默认订阅类型
        return {
            "type": channel,
            "coin": symbol.upper(),
        }

    async def _handle_message(self, message: Dict[str, Any]) -> None:
        """
        处理接收到的消息

        Args:
            message: 消息内容
        """
        # 处理订阅确认
        if message.get("channel") == "subscriptionResponse":
            logger.debug(f"订阅响应: {message}")
            return

        # 处理错误消息
        if "error" in message:
            logger.error(f"Hyperliquid WebSocket 错误: {message}")
            return

        # 获取频道类型
        channel = message.get("channel")
        data = message.get("data")

        if not channel or not data:
            logger.debug(f"收到未知消息: {message}")
            return

        # 根据频道类型分发消息
        if channel == "webData2":
            await self._handle_web_data(data)
        elif channel == "l2Book":
            await self._handle_l2_book(data)
        elif channel == "trades":
            await self._handle_trades(data)
        elif channel == "candle":
            await self._handle_candle(data)
        elif channel == "userEvents":
            await self._handle_user_events(data)
        else:
            logger.debug(f"收到未处理的频道: {channel}")

    async def _handle_web_data(self, data: Dict[str, Any]) -> None:
        """
        处理 webData2 账户数据

        包含: clearinghouseState (账户状态) 和 assetPositions (持仓)
        """
        user = data.get("user", "")
        subscription_key = f"webData2:{user}"

        # 解析 clearinghouseState
        clearinghouse = data.get("clearinghouseState", {})
        margin_summary = clearinghouse.get("marginSummary", {})
        cross_margin = clearinghouse.get("crossMarginSummary", {})

        # 解析账户余额
        account_data = {
            "user": user,
            "timestamp": datetime.utcnow().isoformat(),
            "totalEquity": self._safe_float(margin_summary.get("accountValue")),
            "availableBalance": self._safe_float(cross_margin.get("accountValue", margin_summary.get("accountValue"))),
            "withdrawable": self._safe_float(clearinghouse.get("withdrawable")),
            # 保证金信息
            "crossAccountValue": self._safe_float(cross_margin.get("accountValue")),
            "crossMarginUsed": self._safe_float(cross_margin.get("totalMarginUsed")),
            "crossNotionalPosition": self._safe_float(cross_margin.get("totalNtlPos")),
            "crossMaintenanceMargin": self._safe_float(cross_margin.get("totalRawUsd")),
            # 盈亏
            "totalUnrealizedPnl": self._safe_float(margin_summary.get("totalNtlPos", 0)) - self._safe_float(margin_summary.get("accountValue", 0)),
        }

        # 解析持仓
        positions = []
        asset_positions = data.get("assetPositions", [])

        for asset_pos in asset_positions:
            position = asset_pos.get("position", {})
            if not position:
                continue

            coin = position.get("coin", "")
            szi = self._safe_float(position.get("szi", 0))

            # 跳过空仓位
            if szi == 0:
                continue

            pos_data = {
                "coin": coin,
                "symbol": f"{coin}-PERP",
                "side": "long" if szi > 0 else "short",
                "size": abs(szi),
                "entryPrice": self._safe_float(position.get("entryPx")),
                "markPrice": self._safe_float(position.get("positionValue", 0)) / abs(szi) if szi != 0 else 0,
                "liquidationPrice": self._safe_float(position.get("liquidationPx")),
                "leverage": self._safe_int(position.get("leverage", {}).get("value", 1)),
                "maxLeverage": self._safe_int(position.get("maxLeverage", 50)),
                "marginMode": position.get("leverage", {}).get("type", "cross"),
                "leverageRawUsd": self._safe_float(position.get("leverage", {}).get("rawUsd")),
                "notionalValue": self._safe_float(position.get("positionValue")),
                "unrealizedPnl": self._safe_float(position.get("unrealizedPnl")),
                "marginUsed": self._safe_float(position.get("marginUsed")),
                "returnOnEquity": self._safe_float(position.get("returnOnEquity")),
                # 资金费累计
                "cumFundingAllTime": self._safe_float(position.get("cumFunding", {}).get("allTime")),
                "cumFundingSinceChange": self._safe_float(position.get("cumFunding", {}).get("sinceChange")),
                "cumFundingSinceOpen": self._safe_float(position.get("cumFunding", {}).get("sinceOpen")),
            }
            positions.append(pos_data)

        account_data["positions"] = positions

        await self._notify_callbacks(subscription_key, account_data)

    async def _handle_l2_book(self, data: Dict[str, Any]) -> None:
        """处理订单簿深度数据"""
        coin = data.get("coin", "")
        subscription_key = f"l2Book:{coin}"

        book_data = {
            "symbol": coin,
            "timestamp": data.get("time"),
            "bids": [
                {"price": self._safe_float(level.get("px")), "size": self._safe_float(level.get("sz"))}
                for level in data.get("levels", [[]])[0]
            ],
            "asks": [
                {"price": self._safe_float(level.get("px")), "size": self._safe_float(level.get("sz"))}
                for level in data.get("levels", [[], []])[1] if len(data.get("levels", [])) > 1
            ],
        }

        await self._notify_callbacks(subscription_key, book_data)

    async def _handle_trades(self, data: List[Dict[str, Any]]) -> None:
        """处理成交数据"""
        if not data:
            return

        # Hyperliquid 返回成交数组
        for trade in data:
            coin = trade.get("coin", "")
            subscription_key = f"trades:{coin}"

            trade_data = {
                "symbol": coin,
                "tradeId": trade.get("tid"),
                "timestamp": trade.get("time"),
                "price": self._safe_float(trade.get("px")),
                "size": self._safe_float(trade.get("sz")),
                "side": trade.get("side", "B"),  # B = buy, A = ask/sell
                "hash": trade.get("hash"),
            }

            await self._notify_callbacks(subscription_key, trade_data)

    async def _handle_candle(self, data: Dict[str, Any]) -> None:
        """处理K线数据"""
        coin = data.get("s", "")
        interval = data.get("i", "1h")
        subscription_key = f"candle_{interval}:{coin}"

        candle_data = {
            "symbol": coin,
            "interval": interval,
            "timestamp": data.get("t"),
            "open": self._safe_float(data.get("o")),
            "high": self._safe_float(data.get("h")),
            "low": self._safe_float(data.get("l")),
            "close": self._safe_float(data.get("c")),
            "volume": self._safe_float(data.get("v")),
            "numTrades": data.get("n", 0),
        }

        await self._notify_callbacks(subscription_key, candle_data)

    async def _handle_user_events(self, data: Dict[str, Any]) -> None:
        """
        处理用户事件

        包含: fills (成交), funding (资金费), liquidation (清算)
        """
        user = data.get("user", "")
        subscription_key = f"userEvents:{user}"

        events = data.get("events", [])
        processed_events = []

        for event in events:
            event_type = list(event.keys())[0] if event else None
            event_data = event.get(event_type, {})

            if event_type == "fill":
                processed_events.append({
                    "type": "fill",
                    "coin": event_data.get("coin"),
                    "price": self._safe_float(event_data.get("px")),
                    "size": self._safe_float(event_data.get("sz")),
                    "side": event_data.get("side"),
                    "timestamp": event_data.get("time"),
                    "fee": self._safe_float(event_data.get("fee")),
                    "feeToken": event_data.get("feeToken"),
                    "startPosition": self._safe_float(event_data.get("startPosition")),
                    "closedPnl": self._safe_float(event_data.get("closedPnl")),
                    "hash": event_data.get("hash"),
                    "oid": event_data.get("oid"),
                })
            elif event_type == "funding":
                processed_events.append({
                    "type": "funding",
                    "coin": event_data.get("coin"),
                    "amount": self._safe_float(event_data.get("usdc")),
                    "timestamp": event_data.get("time"),
                    "fundingRate": self._safe_float(event_data.get("fundingRate")),
                })
            elif event_type == "liquidation":
                processed_events.append({
                    "type": "liquidation",
                    "coin": event_data.get("coin"),
                    "side": event_data.get("side"),
                    "size": self._safe_float(event_data.get("sz")),
                    "price": self._safe_float(event_data.get("px")),
                    "timestamp": event_data.get("time"),
                })

        if processed_events:
            await self._notify_callbacks(subscription_key, {
                "user": user,
                "events": processed_events,
            })

    # =========================================================================
    # 便捷订阅方法
    # =========================================================================

    async def subscribe_account(
        self,
        wallet_address: str,
        callback: Optional[Any] = None
    ) -> None:
        """
        订阅账户数据 (仓位、余额、保证金)

        Args:
            wallet_address: 钱包地址
            callback: 回调函数
        """
        await self.subscribe("webData2", wallet_address, callback)

    async def subscribe_user_events(
        self,
        wallet_address: str,
        callback: Optional[Any] = None
    ) -> None:
        """
        订阅用户事件 (成交、资金费、清算)

        Args:
            wallet_address: 钱包地址
            callback: 回调函数
        """
        await self.subscribe("userEvents", wallet_address, callback)

    async def subscribe_orderbook(
        self,
        coin: str,
        callback: Optional[Any] = None
    ) -> None:
        """
        订阅订单簿

        Args:
            coin: 币种 (如 BTC, ETH)
            callback: 回调函数
        """
        await self.subscribe("l2Book", coin, callback)

    async def subscribe_trades(
        self,
        coin: str,
        callback: Optional[Any] = None
    ) -> None:
        """
        订阅成交数据

        Args:
            coin: 币种
            callback: 回调函数
        """
        await self.subscribe("trades", coin, callback)

    async def subscribe_candles(
        self,
        coin: str,
        interval: str = "1h",
        callback: Optional[Any] = None
    ) -> None:
        """
        订阅K线数据

        Args:
            coin: 币种
            interval: 时间间隔 (1m, 15m, 1h, 4h, 1d)
            callback: 回调函数
        """
        await self.subscribe(f"candle_{interval}", coin, callback)

    # =========================================================================
    # 工具方法
    # =========================================================================

    @staticmethod
    def _safe_float(value: Any) -> float:
        """安全转换为浮点数"""
        if value is None:
            return 0.0
        try:
            return float(value)
        except (ValueError, TypeError):
            return 0.0

    @staticmethod
    def _safe_int(value: Any) -> int:
        """安全转换为整数"""
        if value is None:
            return 0
        try:
            return int(value)
        except (ValueError, TypeError):
            return 0
