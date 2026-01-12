"""
API v1 兼容层

保持与旧前端的兼容性，将旧 API 路径重定向到新的 Agent API。
"""

from fastapi import APIRouter

from app.api.v1.chat import router as chat_router

router = APIRouter()
router.include_router(chat_router, prefix="/chat", tags=["Chat (兼容)"])

__all__ = ["router"]
