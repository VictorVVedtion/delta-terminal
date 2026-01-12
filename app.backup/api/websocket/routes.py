"""WebSocket 路由

Delta Terminal WebSocket 端点:
- /ws: 基础 WebSocket 连接 (心跳、消息)
- /ws/market: 市场数据订阅
- /ws/trading: 交易状态推送
- /ws/strategy: 策略执行状态
"""

import asyncio
import json
from datetime import datetime
from enum import Enum
from typing import Any, Optional, Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import BaseModel


# =============================================================================
# 消息类型
# =============================================================================


class WSMessageType(str, Enum):
    """WebSocket 消息类型"""

    # 连接管理
    PING = "ping"
    PONG = "pong"
    WELCOME = "welcome"
    ERROR = "error"

    # 通用消息
    MESSAGE = "message"
    ECHO = "echo"
    BROADCAST = "broadcast"

    # 订阅管理
    SUBSCRIBE = "subscribe"
    UNSUBSCRIBE = "unsubscribe"
    SUBSCRIBED = "subscribed"
    UNSUBSCRIBED = "unsubscribed"

    # 市场数据
    MARKET_TICKER = "market_ticker"
    MARKET_ORDERBOOK = "market_orderbook"
    MARKET_TRADE = "market_trade"
    MARKET_KLINE = "market_kline"

    # 交易状态
    ORDER_UPDATE = "order_update"
    POSITION_UPDATE = "position_update"
    BALANCE_UPDATE = "balance_update"

    # 策略状态
    STRATEGY_STATUS = "strategy_status"
    STRATEGY_SIGNAL = "strategy_signal"
    STRATEGY_TRADE = "strategy_trade"


# =============================================================================
# 连接管理器
# =============================================================================


class ConnectionManager:
    """WebSocket 连接管理器

    管理所有 WebSocket 连接，支持:
    - 连接生命周期管理
    - 个人消息发送
    - 广播消息
    - 频道订阅
    """

    def __init__(self):
        # 所有活跃连接
        self.active_connections: Set[WebSocket] = set()
        # 频道订阅 {channel: Set[WebSocket]}
        self.subscriptions: dict[str, Set[WebSocket]] = {}
        # 连接元数据 {WebSocket: dict}
        self.connection_meta: dict[WebSocket, dict] = {}

    async def connect(
        self,
        websocket: WebSocket,
        wallet_address: Optional[str] = None,
    ) -> None:
        """接受新连接"""
        await websocket.accept()
        self.active_connections.add(websocket)
        self.connection_meta[websocket] = {
            "wallet_address": wallet_address,
            "connected_at": datetime.now().isoformat(),
            "subscriptions": set(),
        }
        print(
            f"[WS] 客户端已连接，当前连接数: {len(self.active_connections)}"
        )

    def disconnect(self, websocket: WebSocket) -> None:
        """断开连接"""
        # 移除所有订阅
        meta = self.connection_meta.get(websocket, {})
        for channel in meta.get("subscriptions", set()):
            if channel in self.subscriptions:
                self.subscriptions[channel].discard(websocket)
                if not self.subscriptions[channel]:
                    del self.subscriptions[channel]

        # 移除连接
        self.active_connections.discard(websocket)
        self.connection_meta.pop(websocket, None)
        print(
            f"[WS] 客户端已断开，当前连接数: {len(self.active_connections)}"
        )

    async def send_json(self, websocket: WebSocket, data: dict) -> bool:
        """发送 JSON 消息到指定连接"""
        try:
            await websocket.send_json(data)
            return True
        except Exception as e:
            print(f"[WS] 发送消息失败: {e}")
            return False

    async def send_personal_message(
        self,
        message: dict,
        websocket: WebSocket,
    ) -> None:
        """发送个人消息"""
        await self.send_json(websocket, message)

    async def broadcast(self, message: dict) -> None:
        """广播消息到所有连接"""
        disconnected = set()
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.add(connection)
        # 清理断开的连接
        for conn in disconnected:
            self.disconnect(conn)

    async def broadcast_to_channel(self, channel: str, message: dict) -> None:
        """广播消息到指定频道"""
        if channel not in self.subscriptions:
            return

        disconnected = set()
        for connection in self.subscriptions[channel]:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.add(connection)
        # 清理断开的连接
        for conn in disconnected:
            self.disconnect(conn)

    def subscribe(self, websocket: WebSocket, channel: str) -> None:
        """订阅频道"""
        if channel not in self.subscriptions:
            self.subscriptions[channel] = set()
        self.subscriptions[channel].add(websocket)

        # 更新连接元数据
        if websocket in self.connection_meta:
            self.connection_meta[websocket]["subscriptions"].add(channel)

    def unsubscribe(self, websocket: WebSocket, channel: str) -> None:
        """取消订阅"""
        if channel in self.subscriptions:
            self.subscriptions[channel].discard(websocket)
            if not self.subscriptions[channel]:
                del self.subscriptions[channel]

        # 更新连接元数据
        if websocket in self.connection_meta:
            self.connection_meta[websocket]["subscriptions"].discard(channel)

    def get_connection_count(self) -> int:
        """获取当前连接数"""
        return len(self.active_connections)

    def get_channel_subscribers(self, channel: str) -> int:
        """获取频道订阅者数量"""
        return len(self.subscriptions.get(channel, set()))


# 全局连接管理器实例
manager = ConnectionManager()

# 路由器
router = APIRouter()


# =============================================================================
# 消息处理
# =============================================================================


async def handle_message(
    websocket: WebSocket,
    message: dict,
) -> Optional[dict]:
    """处理接收到的消息"""
    msg_type = message.get("type")

    # 心跳
    if msg_type == WSMessageType.PING:
        return {"type": WSMessageType.PONG}

    # 订阅
    if msg_type == WSMessageType.SUBSCRIBE:
        channel = message.get("channel")
        if channel:
            manager.subscribe(websocket, channel)
            return {
                "type": WSMessageType.SUBSCRIBED,
                "channel": channel,
            }
        return {
            "type": WSMessageType.ERROR,
            "message": "缺少 channel 参数",
        }

    # 取消订阅
    if msg_type == WSMessageType.UNSUBSCRIBE:
        channel = message.get("channel")
        if channel:
            manager.unsubscribe(websocket, channel)
            return {
                "type": WSMessageType.UNSUBSCRIBED,
                "channel": channel,
            }
        return {
            "type": WSMessageType.ERROR,
            "message": "缺少 channel 参数",
        }

    # 普通消息 - 回显
    if msg_type == WSMessageType.MESSAGE:
        content = message.get("content", "")
        return {
            "type": WSMessageType.ECHO,
            "content": content,
        }

    # 未知消息类型
    return {
        "type": WSMessageType.ERROR,
        "message": f"未知的消息类型: {msg_type}",
    }


# =============================================================================
# WebSocket 端点
# =============================================================================


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    基础 WebSocket 端点

    支持:
    - 心跳 (ping/pong)
    - 消息回显
    - 频道订阅

    消息格式:
    ```json
    {
        "type": "ping" | "subscribe" | "unsubscribe" | "message",
        "channel": "optional_channel",
        "content": "optional_content"
    }
    ```
    """
    await manager.connect(websocket)

    try:
        # 发送欢迎消息
        await manager.send_personal_message(
            {
                "type": WSMessageType.WELCOME,
                "message": "欢迎连接 Delta Terminal WebSocket 服务",
                "timestamp": datetime.now().isoformat(),
                "connection_count": manager.get_connection_count(),
            },
            websocket,
        )

        # 消息循环
        while True:
            try:
                # 等待消息，超时 60 秒
                message = await asyncio.wait_for(
                    websocket.receive_json(),
                    timeout=60.0,
                )

                # 处理消息
                response = await handle_message(websocket, message)
                if response:
                    await manager.send_personal_message(response, websocket)

            except asyncio.TimeoutError:
                # 超时发送心跳
                await manager.send_personal_message(
                    {"type": WSMessageType.PING},
                    websocket,
                )

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"[WS] 错误: {e}")
        manager.disconnect(websocket)


@router.websocket("/ws/market")
async def websocket_market_endpoint(websocket: WebSocket):
    """
    市场数据 WebSocket 端点

    自动订阅市场数据更新:
    - ticker: 实时价格
    - orderbook: 订单簿
    - trades: 成交记录

    订阅消息:
    ```json
    {
        "type": "subscribe",
        "channel": "ticker:BTC/USDT"
    }
    ```
    """
    await manager.connect(websocket)

    try:
        await manager.send_personal_message(
            {
                "type": WSMessageType.WELCOME,
                "message": "已连接到市场数据频道",
                "available_channels": [
                    "ticker:{symbol}",
                    "orderbook:{symbol}",
                    "trades:{symbol}",
                    "kline:{symbol}:{interval}",
                ],
            },
            websocket,
        )

        while True:
            try:
                message = await asyncio.wait_for(
                    websocket.receive_json(),
                    timeout=60.0,
                )

                response = await handle_message(websocket, message)
                if response:
                    await manager.send_personal_message(response, websocket)

            except asyncio.TimeoutError:
                await manager.send_personal_message(
                    {"type": WSMessageType.PING},
                    websocket,
                )

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"[WS Market] 错误: {e}")
        manager.disconnect(websocket)


@router.websocket("/ws/trading")
async def websocket_trading_endpoint(
    websocket: WebSocket,
    wallet_address: Optional[str] = None,
):
    """
    交易状态 WebSocket 端点

    推送交易相关更新:
    - 订单状态变更
    - 持仓变化
    - 账户余额更新

    需要钱包地址认证。
    """
    await manager.connect(websocket, wallet_address)

    try:
        await manager.send_personal_message(
            {
                "type": WSMessageType.WELCOME,
                "message": "已连接到交易状态频道",
                "wallet_address": wallet_address,
                "channels": ["orders", "positions", "balance"],
            },
            websocket,
        )

        # 自动订阅用户相关频道
        if wallet_address:
            manager.subscribe(websocket, f"orders:{wallet_address}")
            manager.subscribe(websocket, f"positions:{wallet_address}")
            manager.subscribe(websocket, f"balance:{wallet_address}")

        while True:
            try:
                message = await asyncio.wait_for(
                    websocket.receive_json(),
                    timeout=60.0,
                )

                response = await handle_message(websocket, message)
                if response:
                    await manager.send_personal_message(response, websocket)

            except asyncio.TimeoutError:
                await manager.send_personal_message(
                    {"type": WSMessageType.PING},
                    websocket,
                )

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"[WS Trading] 错误: {e}")
        manager.disconnect(websocket)


@router.websocket("/ws/strategy/{strategy_id}")
async def websocket_strategy_endpoint(
    websocket: WebSocket,
    strategy_id: str,
):
    """
    策略执行状态 WebSocket 端点

    推送特定策略的执行状态:
    - 策略状态变更
    - 交易信号
    - 执行的交易

    参数:
    - strategy_id: 策略 ID
    """
    await manager.connect(websocket)

    try:
        await manager.send_personal_message(
            {
                "type": WSMessageType.WELCOME,
                "message": f"已连接到策略 {strategy_id} 状态频道",
                "strategy_id": strategy_id,
            },
            websocket,
        )

        # 自动订阅策略相关频道
        manager.subscribe(websocket, f"strategy:{strategy_id}")
        manager.subscribe(websocket, f"strategy:{strategy_id}:signals")
        manager.subscribe(websocket, f"strategy:{strategy_id}:trades")

        while True:
            try:
                message = await asyncio.wait_for(
                    websocket.receive_json(),
                    timeout=60.0,
                )

                response = await handle_message(websocket, message)
                if response:
                    await manager.send_personal_message(response, websocket)

            except asyncio.TimeoutError:
                await manager.send_personal_message(
                    {"type": WSMessageType.PING},
                    websocket,
                )

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"[WS Strategy] 错误: {e}")
        manager.disconnect(websocket)


# =============================================================================
# 导出
# =============================================================================

__all__ = [
    "router",
    "manager",
    "ConnectionManager",
    "WSMessageType",
]
