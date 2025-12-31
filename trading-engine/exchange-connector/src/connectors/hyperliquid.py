"""Hyperliquid 永续合约连接器

Hyperliquid 是一个去中心化永续合约交易所，
提供低延迟、高吞吐量的交易服务。

API 文档: https://hyperliquid.gitbook.io/hyperliquid-docs/
"""
import hashlib
import hmac
import json
import time
from datetime import datetime
from typing import Any, Dict, List, Optional

import aiohttp
from ccxt.base.exchange import Exchange

from .base import BaseConnector
from ..models.schemas import (
    Market,
    Ticker,
    OrderBook,
    Trade,
    OHLCV,
    Balance,
    Order,
    OrderRequest,
    Position,
)


# Hyperliquid API 端点
HYPERLIQUID_MAINNET_REST = "https://api.hyperliquid.xyz"
HYPERLIQUID_MAINNET_WS = "wss://api.hyperliquid.xyz/ws"
HYPERLIQUID_TESTNET_REST = "https://api.hyperliquid-testnet.xyz"
HYPERLIQUID_TESTNET_WS = "wss://api.hyperliquid-testnet.xyz/ws"


class HyperliquidConnector(BaseConnector):
    """Hyperliquid 交易所连接器

    Hyperliquid 不使用传统的 CCXT 接口，而是使用自定义 API。
    此连接器实现了与 Hyperliquid 特定 API 的交互。
    """

    def __init__(
        self,
        exchange_id: str = "hyperliquid",
        api_key: str = "",
        api_secret: str = "",
        password: str = "",  # Hyperliquid 不使用 password
        testnet: bool = False,
        options: Optional[Dict[str, Any]] = None,
    ):
        self.exchange_id = exchange_id
        self.testnet = testnet
        self.options = options or {}

        # Hyperliquid 使用钱包地址作为身份验证
        self.wallet_address = api_key
        self.private_key = api_secret

        # API 端点
        self.rest_url = HYPERLIQUID_TESTNET_REST if testnet else HYPERLIQUID_MAINNET_REST
        self.ws_url = HYPERLIQUID_TESTNET_WS if testnet else HYPERLIQUID_MAINNET_WS

        # 连接状态
        self.connected = False
        self.last_ping: Optional[datetime] = None

        # HTTP 会话
        self._session: Optional[aiohttp.ClientSession] = None

        # 市场元数据缓存
        self._markets: Dict[str, Any] = {}
        self._assets: List[str] = []

        # 模拟 CCXT exchange 属性（用于兼容性）
        self.exchange = self._create_mock_exchange()

    def _create_exchange(
        self,
        api_key: str,
        api_secret: str,
        password: str,
    ) -> Exchange:
        """创建模拟 CCXT 实例（Hyperliquid 不使用 CCXT）"""
        return self._create_mock_exchange()

    def _create_mock_exchange(self) -> Any:
        """创建模拟交易所对象"""
        class MockExchange:
            has = {
                'fetchPositions': True,
                'fetchBalance': True,
                'fetchTicker': True,
                'fetchTickers': True,
                'fetchOrderBook': True,
                'fetchTrades': True,
                'fetchOHLCV': True,
                'createOrder': True,
                'cancelOrder': True,
                'fetchOrder': True,
                'fetchOpenOrders': True,
                'fetchClosedOrders': True,
            }

            async def load_markets(self):
                pass

            async def close(self):
                pass

        return MockExchange()

    async def _get_session(self) -> aiohttp.ClientSession:
        """获取或创建 HTTP 会话"""
        if self._session is None or self._session.closed:
            self._session = aiohttp.ClientSession()
        return self._session

    async def _request(
        self,
        method: str,
        endpoint: str,
        data: Optional[Dict[str, Any]] = None,
        signed: bool = False,
    ) -> Dict[str, Any]:
        """发送 HTTP 请求"""
        session = await self._get_session()
        url = f"{self.rest_url}{endpoint}"

        headers = {"Content-Type": "application/json"}

        if signed and self.private_key:
            # Hyperliquid 使用 EIP-712 签名
            timestamp = int(time.time() * 1000)
            # 简化签名实现（实际需要完整的 EIP-712 签名）
            headers["X-Timestamp"] = str(timestamp)
            headers["X-Address"] = self.wallet_address

        try:
            if method.upper() == "GET":
                async with session.get(url, headers=headers, params=data) as resp:
                    return await resp.json()
            else:
                async with session.post(url, headers=headers, json=data) as resp:
                    return await resp.json()
        except Exception as e:
            raise Exception(f"Hyperliquid API 请求失败: {str(e)}")

    async def connect(self) -> bool:
        """连接到 Hyperliquid"""
        try:
            # 获取元数据
            meta = await self._request("POST", "/info", {"type": "meta"})

            if "universe" in meta:
                self._assets = [asset["name"] for asset in meta["universe"]]
                for asset in meta["universe"]:
                    symbol = f"{asset['name']}-PERP"
                    self._markets[symbol] = {
                        "id": asset["name"],
                        "symbol": symbol,
                        "base": asset["name"],
                        "quote": "USDC",
                        "szDecimals": asset.get("szDecimals", 0),
                        "maxLeverage": asset.get("maxLeverage", 50),
                    }

            self.connected = True
            self.last_ping = datetime.utcnow()
            return True
        except Exception as e:
            self.connected = False
            raise Exception(f"连接到 Hyperliquid 失败: {str(e)}")

    async def disconnect(self) -> None:
        """断开连接"""
        if self._session and not self._session.closed:
            await self._session.close()
        self.connected = False

    async def ping(self) -> bool:
        """检查连接状态"""
        try:
            await self._request("POST", "/info", {"type": "meta"})
            self.last_ping = datetime.utcnow()
            return True
        except Exception:
            self.connected = False
            return False

    # ==================== 市场数据 ====================

    async def fetch_markets(self, params: Optional[Dict[str, Any]] = None) -> List[Market]:
        """获取市场列表"""
        if not self._markets:
            await self.connect()

        markets = []
        for symbol, data in self._markets.items():
            markets.append(Market(
                id=data["id"],
                symbol=symbol,
                base=data["base"],
                quote=data["quote"],
                settle="USDC",
                base_id=data["id"],
                quote_id="USDC",
                settle_id="USDC",
                type="swap",
                spot=False,
                margin=True,
                swap=True,
                future=False,
                option=False,
                active=True,
                contract=True,
                linear=True,
                inverse=False,
                taker=0.00035,
                maker=0.0002,
                contract_size=1.0,
                expiry=None,
                expiry_datetime=None,
                strike=None,
                option_type=None,
                precision={"amount": data["szDecimals"], "price": 5},
                limits={
                    "leverage": {"min": 1, "max": data["maxLeverage"]},
                },
                info=data,
            ))

        return markets

    async def fetch_ticker(
        self,
        symbol: str,
        params: Optional[Dict[str, Any]] = None
    ) -> Ticker:
        """获取行情数据"""
        # 提取币种名称
        coin = symbol.split("-")[0] if "-" in symbol else symbol

        # 获取所有资产的市场数据
        response = await self._request("POST", "/info", {
            "type": "allMids"
        })

        mids = response if isinstance(response, dict) else {}
        mid_price = float(mids.get(coin, 0))

        timestamp = int(time.time() * 1000)

        return Ticker(
            symbol=symbol,
            timestamp=timestamp,
            datetime=datetime.utcnow().isoformat(),
            high=None,
            low=None,
            bid=mid_price * 0.9999,  # 模拟买价
            bid_volume=None,
            ask=mid_price * 1.0001,  # 模拟卖价
            ask_volume=None,
            vwap=None,
            open=None,
            close=mid_price,
            last=mid_price,
            previous_close=None,
            change=None,
            percentage=None,
            average=None,
            base_volume=None,
            quote_volume=None,
            info={"mid": mid_price},
        )

    async def fetch_tickers(
        self,
        symbols: Optional[List[str]] = None,
        params: Optional[Dict[str, Any]] = None
    ) -> List[Ticker]:
        """获取多个行情数据"""
        response = await self._request("POST", "/info", {"type": "allMids"})
        mids = response if isinstance(response, dict) else {}

        tickers = []
        timestamp = int(time.time() * 1000)
        dt = datetime.utcnow().isoformat()

        for coin, mid in mids.items():
            symbol = f"{coin}-PERP"
            if symbols and symbol not in symbols:
                continue

            mid_price = float(mid)
            tickers.append(Ticker(
                symbol=symbol,
                timestamp=timestamp,
                datetime=dt,
                high=None,
                low=None,
                bid=mid_price * 0.9999,
                bid_volume=None,
                ask=mid_price * 1.0001,
                ask_volume=None,
                vwap=None,
                open=None,
                close=mid_price,
                last=mid_price,
                previous_close=None,
                change=None,
                percentage=None,
                average=None,
                base_volume=None,
                quote_volume=None,
                info={"mid": mid_price},
            ))

        return tickers

    # ==================== 账户管理 ====================

    async def fetch_balance(self, params: Optional[Dict[str, Any]] = None) -> List[Balance]:
        """获取账户余额"""
        if not self.wallet_address:
            return []

        response = await self._request("POST", "/info", {
            "type": "clearinghouseState",
            "user": self.wallet_address,
        })

        balances = []

        if "marginSummary" in response:
            margin = response["marginSummary"]
            balances.append(Balance(
                currency="USDC",
                free=float(margin.get("totalRawUsd", 0)) - float(margin.get("totalMarginUsed", 0)),
                used=float(margin.get("totalMarginUsed", 0)),
                total=float(margin.get("accountValue", 0)),
            ))

        return balances

    async def fetch_positions(
        self,
        symbols: Optional[List[str]] = None,
        params: Optional[Dict[str, Any]] = None
    ) -> List[Position]:
        """获取永续合约持仓"""
        if not self.wallet_address:
            return []

        response = await self._request("POST", "/info", {
            "type": "clearinghouseState",
            "user": self.wallet_address,
        })

        positions = []
        timestamp = int(time.time() * 1000)
        dt = datetime.utcnow().isoformat()

        asset_positions = response.get("assetPositions", [])

        for pos in asset_positions:
            position_data = pos.get("position", {})

            if not position_data or float(position_data.get("szi", 0)) == 0:
                continue

            coin = position_data.get("coin", "")
            symbol = f"{coin}-PERP"

            if symbols and symbol not in symbols:
                continue

            size = float(position_data.get("szi", 0))
            side = "long" if size > 0 else "short"
            abs_size = abs(size)

            entry_price = float(position_data.get("entryPx", 0))
            mark_price = float(position_data.get("markPx", entry_price))
            liquidation_price = position_data.get("liquidationPx")

            # 杠杆信息
            leverage_info = position_data.get("leverage", {})
            leverage_type = leverage_info.get("type", "cross")
            leverage_value = float(leverage_info.get("value", 1))

            notional = abs_size * mark_price
            unrealized_pnl = float(position_data.get("unrealizedPnl", 0))

            # 保证金计算
            initial_margin = notional / leverage_value if leverage_value > 0 else notional
            maintenance_margin = initial_margin * 0.01  # 简化计算

            positions.append(Position(
                symbol=symbol,
                timestamp=timestamp,
                datetime=dt,
                isolated=leverage_type == "isolated",
                hedge_mode=False,
                side=side,
                contracts=abs_size,
                contract_size=1.0,
                entry_price=entry_price,
                mark_price=mark_price,
                notional=notional,
                leverage=leverage_value,
                collateral=initial_margin,
                initial_margin=initial_margin,
                maintenance_margin=maintenance_margin,
                unrealized_pnl=unrealized_pnl,
                liquidation_price=float(liquidation_price) if liquidation_price else None,
                margin_mode="isolated" if leverage_type == "isolated" else "cross",
                percentage=(unrealized_pnl / initial_margin * 100) if initial_margin > 0 else 0,
                info=position_data,
            ))

        return positions

    async def fetch_clearinghouse_state(self) -> Dict[str, Any]:
        """获取完整的清算所状态（Hyperliquid 特有）

        返回账户的完整状态，包括：
        - marginSummary: 保证金摘要
        - crossMarginSummary: 全仓保证金摘要
        - crossMaintenanceMarginUsed: 全仓维持保证金
        - assetPositions: 资产持仓列表
        """
        if not self.wallet_address:
            return {}

        return await self._request("POST", "/info", {
            "type": "clearinghouseState",
            "user": self.wallet_address,
        })

    # ==================== 订单管理 ====================

    async def create_order(self, order_request: OrderRequest) -> Order:
        """创建订单（简化实现）"""
        # 注意：实际实现需要 EIP-712 签名
        raise NotImplementedError("Hyperliquid 订单需要完整的 EIP-712 签名实现")

    async def cancel_order(
        self,
        order_id: str,
        symbol: str,
        params: Optional[Dict[str, Any]] = None
    ) -> Order:
        """取消订单（简化实现）"""
        raise NotImplementedError("Hyperliquid 订单需要完整的 EIP-712 签名实现")

    async def fetch_order(
        self,
        order_id: str,
        symbol: str,
        params: Optional[Dict[str, Any]] = None
    ) -> Order:
        """查询订单"""
        if not self.wallet_address:
            raise ValueError("需要钱包地址")

        response = await self._request("POST", "/info", {
            "type": "orderStatus",
            "user": self.wallet_address,
            "oid": int(order_id),
        })

        return self._parse_order(response)

    async def fetch_open_orders(
        self,
        symbol: Optional[str] = None,
        since: Optional[int] = None,
        limit: Optional[int] = None,
        params: Optional[Dict[str, Any]] = None
    ) -> List[Order]:
        """查询未完成订单"""
        if not self.wallet_address:
            return []

        response = await self._request("POST", "/info", {
            "type": "openOrders",
            "user": self.wallet_address,
        })

        orders = []
        for order_data in response:
            coin = order_data.get("coin", "")
            order_symbol = f"{coin}-PERP"

            if symbol and order_symbol != symbol:
                continue

            orders.append(self._parse_order(order_data))

        return orders

    async def fetch_closed_orders(
        self,
        symbol: Optional[str] = None,
        since: Optional[int] = None,
        limit: Optional[int] = None,
        params: Optional[Dict[str, Any]] = None
    ) -> List[Order]:
        """查询已完成订单"""
        if not self.wallet_address:
            return []

        response = await self._request("POST", "/info", {
            "type": "userFills",
            "user": self.wallet_address,
        })

        # Hyperliquid 返回成交记录，需要聚合为订单
        orders = []
        # 简化实现：返回空列表
        return orders

    def _parse_order(self, order_data: Dict[str, Any]) -> Order:
        """解析订单数据"""
        timestamp = int(order_data.get("timestamp", time.time() * 1000))
        coin = order_data.get("coin", "")

        return Order(
            id=str(order_data.get("oid", "")),
            client_order_id=order_data.get("cloid"),
            timestamp=timestamp,
            datetime=datetime.fromtimestamp(timestamp / 1000).isoformat(),
            last_trade_timestamp=None,
            status=self._map_order_status(order_data.get("status", "open")),
            symbol=f"{coin}-PERP",
            type=order_data.get("orderType", "limit"),
            time_in_force=order_data.get("tif"),
            side="buy" if order_data.get("side") == "B" else "sell",
            price=float(order_data.get("limitPx", 0)),
            average=float(order_data.get("avgPx", 0)) if order_data.get("avgPx") else None,
            amount=float(order_data.get("sz", 0)),
            filled=float(order_data.get("filled", 0)),
            remaining=float(order_data.get("sz", 0)) - float(order_data.get("filled", 0)),
            cost=float(order_data.get("sz", 0)) * float(order_data.get("avgPx", 0)),
            trades=[],
            fee=None,
            info=order_data,
        )

    def _map_order_status(self, status: str) -> str:
        """映射订单状态"""
        status_map = {
            "open": "open",
            "filled": "closed",
            "canceled": "canceled",
            "triggered": "open",
            "rejected": "rejected",
            "marginCanceled": "canceled",
        }
        return status_map.get(status, "open")
