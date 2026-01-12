"""
Agent API 路由
"""

from fastapi import APIRouter

from app.api.agent.trading import router as trading_router

router = APIRouter()
router.include_router(trading_router, prefix="/trading", tags=["交易Agent"])

__all__ = ["router"]
