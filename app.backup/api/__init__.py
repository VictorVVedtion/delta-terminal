"""Delta Terminal API 模块

统一管理所有 API 路由，包括:
- v1/chat: 核心 SSE 流式对话接口
- v1/strategy: 策略管理 API
- v1/health: 健康检查端点
- websocket: WebSocket 实时通信
- sse: SSE 流式响应辅助工具
"""

from app.api.router import api_router

__all__ = ["api_router"]
