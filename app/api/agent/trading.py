"""
Trading Agent API

Riverbit 策略分析大师 - 交易参数收集与市场分析

模式:
- strategy: 交易策略分析，返回 A2UI JSON 组件
- chat: 纯对话市场分析

模型:
- deepseek: DeepSeek V3
- claude: Claude Sonnet
"""

import uuid
from functools import lru_cache
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse

from app.agents.market import MarketAgentRunner, MarketUseCase, SSEConcurrencyError
from app.core.ratelimit import rate_limit
from app.core.responses import ok
from app.schemas.trading_agent import ChatRequest

router = APIRouter()

# SSE 响应头
SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


# =============================================================================
# 依赖注入
# =============================================================================


@lru_cache
def get_market_runner() -> MarketAgentRunner:
    """获取 MarketAgentRunner（单例，便于测试时替换）"""
    return MarketAgentRunner()


def get_market_usecase(
    runner: MarketAgentRunner = Depends(get_market_runner),
) -> MarketUseCase:
    """获取 MarketUseCase"""
    return MarketUseCase(runner)


# =============================================================================
# 路由
# =============================================================================


@router.post("/chat/stream")
async def chat_stream(
    request: ChatRequest,
    http_request: Request,
    usecase: MarketUseCase = Depends(get_market_usecase),
    _: None = Depends(rate_limit(times=3, seconds=60)),
) -> StreamingResponse:
    """
    流式对话接口 (SSE)

    Riverbit 策略分析大师，根据模式提供不同服务：
    - strategy: 交易策略分析，返回 A2UI JSON 组件引导用户完成交易参数设置
    - chat: 纯对话市场分析，提供市场行情解读和交易建议
    """
    session_id = request.session_id or str(uuid.uuid4())

    # 构建响应头
    headers = {
        **SSE_HEADERS,
        "X-RateLimit-Limit": str(getattr(http_request.state, "ratelimit_limit", 10)),
        "X-RateLimit-Remaining": str(
            getattr(http_request.state, "ratelimit_remaining", 0)
        ),
        "X-RateLimit-Reset": str(getattr(http_request.state, "ratelimit_reset", 60)),
    }

    # 处理 input：如果是 ActionInput 对象，转换为 dict
    user_input: str | dict
    if isinstance(request.input, str):
        user_input = request.input
    else:
        user_input = request.input.model_dump(exclude_none=True)

    try:
        return StreamingResponse(
            usecase.chat_stream(
                session_id=session_id,
                user_input=user_input,
                wallet_address=request.wallet_address or "0x",
                model=request.model.value,
                mode=request.mode.value,
            ),
            media_type="text/event-stream",
            headers=headers,
        )
    except SSEConcurrencyError as e:
        raise HTTPException(status_code=503, detail=e.message)


@router.get("/session/{session_id}")
async def get_session(
    session_id: str,
    usecase: MarketUseCase = Depends(get_market_usecase),
) -> Any:
    """获取会话状态"""
    session = await usecase.get_session(session_id)

    if session is None:
        return ok(data=None, message="会话不存在")

    return ok(data=session)


@router.delete("/session/{session_id}")
async def delete_session(
    session_id: str,
    usecase: MarketUseCase = Depends(get_market_usecase),
) -> Any:
    """删除会话"""
    await usecase.delete_session(session_id)
    return ok(message="会话已删除")
