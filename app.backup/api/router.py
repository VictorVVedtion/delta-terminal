"""API 路由配置

统一管理所有路由，各业务模块只负责定义路由函数。
"""

from fastapi import APIRouter

from app.api.v1 import chat, health, strategy
from app.api.websocket import routes as ws_routes

# 创建主路由器
api_router = APIRouter()

# 挂载 v1 API 路由
api_router.include_router(chat.router, prefix="/api/v1", tags=["Chat"])
api_router.include_router(strategy.router, prefix="/api/v1", tags=["Strategy"])
api_router.include_router(health.router, prefix="/api/v1", tags=["Health"])

# 挂载 WebSocket 路由
api_router.include_router(ws_routes.router, tags=["WebSocket"])

__all__ = ["api_router"]
