"""WebSocket 实时通信模块

提供 WebSocket 实时双向通信功能:
- 实时市场数据推送
- 交易状态更新
- 策略执行状态
- 多客户端广播
"""

from app.api.websocket.routes import (
    ConnectionManager,
    WSMessageType,
    manager,
    router,
)

__all__ = [
    "router",
    "manager",
    "ConnectionManager",
    "WSMessageType",
]
