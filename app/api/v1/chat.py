"""
Chat API v1 兼容层

重定向旧的 /api/v1/chat/* 端点到新的 /api/agent/trading/* 端点
"""

import uuid
from functools import lru_cache
from typing import Any

from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.agents.market import MarketAgentRunner, MarketUseCase
from app.core.responses import ok

router = APIRouter()

# SSE 响应头
SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "X-Accel-Buffering": "no",
}


# =============================================================================
# Request/Response Models
# =============================================================================


class ChatMessageRequest(BaseModel):
    """兼容旧前端的消息请求格式"""

    message: str
    user_id: str = ""
    conversation_id: str = ""
    context: dict[str, Any] = Field(default_factory=dict)
    collected_params: dict[str, Any] = Field(default_factory=dict)


class ChatMessageResponse(BaseModel):
    """兼容旧前端的消息响应格式"""

    message: str
    conversation_id: str
    intent: str = ""
    confidence: float = 0.0
    extracted_params: dict[str, Any] = Field(default_factory=dict)
    suggested_actions: list[str] = Field(default_factory=list)
    timestamp: str = ""
    insight: dict[str, Any] | None = None


# =============================================================================
# 依赖注入
# =============================================================================


@lru_cache
def get_market_runner() -> MarketAgentRunner:
    """获取 MarketAgentRunner（单例）"""
    return MarketAgentRunner()


def get_market_usecase(
    runner: MarketAgentRunner = Depends(get_market_runner),
) -> MarketUseCase:
    """获取 MarketUseCase"""
    return MarketUseCase(runner)


# =============================================================================
# 路由
# =============================================================================


@router.post("/message")
async def chat_message(
    request: ChatMessageRequest,
    usecase: MarketUseCase = Depends(get_market_usecase),
) -> dict[str, Any]:
    """
    非流式消息端点 (兼容旧前端)

    将请求转发到新的 Agent API 并转换响应格式
    """
    import json

    session_id = request.conversation_id or str(uuid.uuid4())

    # 收集完整响应
    full_response = ""
    async for sse_block in usecase.chat_stream(
        session_id=session_id,
        user_input=request.message,
        wallet_address="",
        model="qwen",
        mode="chat",
    ):
        # SSE 块格式: "event: stream\ndata: {...}\n\n"
        # 解析 data 行
        for line in sse_block.split("\n"):
            if line.startswith("data: "):
                try:
                    event_data = json.loads(line[6:])
                    if event_data.get("type") == "token":
                        full_response += event_data.get("content", "")
                except (json.JSONDecodeError, ValueError):
                    pass

    # 返回兼容格式
    return ok(
        data={
            "message": full_response or "处理完成",
            "conversation_id": session_id,
            "intent": "market_analysis",
            "confidence": 0.8,
            "extracted_params": {},
            "suggested_actions": [],
            "timestamp": "",
            "insight": None,
        }
    )


class SSEStreamRequest(BaseModel):
    """SSE 流式请求格式"""

    message: str
    user_id: str = ""
    conversation_id: str = ""
    context: dict[str, Any] = Field(default_factory=dict)


async def _stream_generator(
    usecase: MarketUseCase,
    session_id: str,
    message: str,
) -> Any:
    """包装 chat_stream 为 SSE 流生成器"""
    async for sse_line in usecase.chat_stream(
        session_id=session_id,
        user_input=message,
        wallet_address="",
        model="qwen",
        mode="chat",
    ):
        yield sse_line


@router.get("/reasoning/stream")
async def reasoning_stream_get(
    request: Request,
    message: str = Query(..., description="用户消息"),
    conversation_id: str = Query("", description="会话 ID"),
    usecase: MarketUseCase = Depends(get_market_usecase),
) -> StreamingResponse:
    """
    SSE 流式推理端点 (GET 方式, 兼容旧前端)

    将请求转发到新的 Agent API
    """
    session_id = conversation_id or str(uuid.uuid4())

    return StreamingResponse(
        _stream_generator(usecase, session_id, message),
        media_type="text/event-stream",
        headers=SSE_HEADERS,
    )


@router.post("/reasoning/stream")
async def reasoning_stream_post(
    request: SSEStreamRequest,
    usecase: MarketUseCase = Depends(get_market_usecase),
) -> StreamingResponse:
    """
    SSE 流式推理端点 (POST 方式, 兼容前端 API route)

    将请求转发到新的 Agent API
    """
    session_id = request.conversation_id or str(uuid.uuid4())

    return StreamingResponse(
        _stream_generator(usecase, session_id, request.message),
        media_type="text/event-stream",
        headers=SSE_HEADERS,
    )
