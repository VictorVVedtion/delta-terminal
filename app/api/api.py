"""
API 路由配置

统一管理所有路由，各业务模块只负责定义路由函数。
"""

from fastapi import APIRouter

from app.api.agent import router as agent_router
from app.api.common.routes import router as common_router
from app.api.v1 import router as v1_compat_router
from app.api.websocket.routes import router as ws_router
from app.backtest.api.router import api_router as backtest_router

# 创建主路由器
api_router = APIRouter()

# 挂载所有路由
api_router.include_router(agent_router, prefix="/api/agent", tags=["Agent"])
api_router.include_router(common_router, prefix="/api/docs", tags=["通用"])
api_router.include_router(v1_compat_router, prefix="/api/v1", tags=["兼容层"])
api_router.include_router(ws_router, tags=["WebSocket"])
api_router.include_router(backtest_router, prefix="/api/v1", tags=["回测"])
