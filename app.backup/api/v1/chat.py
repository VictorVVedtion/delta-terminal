"""Chat/Agent API

Delta Terminal 核心对话接口 - AI 驱动的交易策略对话

模式:
- agent: 智能 Agent 模式，支持工具调用和策略生成，返回 A2UI 组件
- chat: 纯对话模式，提供市场分析和交易建议

模型:
- deepseek: DeepSeek V3 (默认)
- claude: Claude Sonnet
"""

import json
import logging
import uuid
from enum import Enum
from typing import Any, Optional, Union

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.api.sse.streaming import SSE_HEADERS, create_sse_response
from app.agent_core.session.memory_manager import get_memory_session_manager
from app.agent_core import StreamEventType

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/chat", tags=["Chat"])


# =============================================================================
# 枚举类型
# =============================================================================


class ChatMode(str, Enum):
    """对话模式"""

    AGENT = "agent"  # Agent 模式，支持工具调用
    CHAT = "chat"  # 纯对话模式


class ModelType(str, Enum):
    """模型类型"""

    DEEPSEEK = "deepseek"  # DeepSeek V3
    CLAUDE = "claude"  # Claude Sonnet


class ActionType(str, Enum):
    """A2UI 动作类型"""

    SELECT = "select"  # 选择操作
    CONFIRM = "confirm"  # 确认操作
    CANCEL = "cancel"  # 取消操作
    MODIFY = "modify"  # 修改操作
    SUBMIT = "submit"  # 提交操作


# =============================================================================
# 请求/响应模型
# =============================================================================


class ActionInput(BaseModel):
    """A2UI 动作输入"""

    action: ActionType = Field(description="动作类型")
    card_id: Optional[str] = Field(default=None, description="卡片 ID")
    payload: dict = Field(default_factory=dict, description="动作数据")


class ChatRequest(BaseModel):
    """对话请求"""

    session_id: Optional[str] = Field(
        default=None,
        description="会话 ID (不提供则自动生成)",
    )
    input: Union[str, ActionInput] = Field(
        description="用户输入 (文本或 A2UI 动作)",
    )
    wallet_address: Optional[str] = Field(
        default=None,
        description="用户钱包地址",
    )
    model: ModelType = Field(
        default=ModelType.DEEPSEEK,
        description="使用的 LLM 模型",
    )
    mode: ChatMode = Field(
        default=ChatMode.AGENT,
        description="对话模式",
    )
    context: Optional[dict] = Field(
        default=None,
        description="额外上下文信息",
    )


class ActionRequest(BaseModel):
    """A2UI 卡片动作请求"""

    action: ActionType = Field(description="动作类型")
    card_id: str = Field(description="卡片 ID")
    payload: dict = Field(default_factory=dict, description="动作数据")


class SessionResponse(BaseModel):
    """会话响应"""

    session_id: str = Field(description="会话 ID")
    status: str = Field(description="会话状态")
    messages: list = Field(default_factory=list, description="消息历史")
    context: dict = Field(default_factory=dict, description="会话上下文")
    created_at: Optional[str] = Field(default=None, description="创建时间")
    updated_at: Optional[str] = Field(default=None, description="更新时间")


class ApiResponse(BaseModel):
    """通用 API 响应"""

    success: bool = Field(default=True, description="是否成功")
    message: str = Field(default="ok", description="响应消息")
    data: Optional[Any] = Field(default=None, description="响应数据")


# =============================================================================
# 路由端点
# =============================================================================


@router.post("", response_class=StreamingResponse)
@router.post("/stream", response_class=StreamingResponse)
async def chat_stream(
    request: ChatRequest,
    http_request: Request,
) -> StreamingResponse:
    """
    流式对话接口 (SSE)

    Delta Terminal 核心对话端点，根据模式提供不同服务：
    - agent: 智能 Agent 模式，支持工具调用和策略生成
    - chat: 纯对话市场分析，提供市场行情解读和交易建议

    响应格式:
    - SSE (Server-Sent Events) 流式响应
    - 事件类型: token, step, card, tool_call, tool_result, thought, end, error

    示例:
    ```
    event: token
    data: {"content": "根据当前市场..."}

    event: card
    data: {"card_type": "strategy_form", "data": {...}}

    event: end
    data: {"session_id": "xxx", "status": "completed"}
    ```
    """
    session_id = request.session_id or str(uuid.uuid4())

    # 构建响应头
    headers = {
        **SSE_HEADERS,
        "X-Session-ID": session_id,
        "X-RateLimit-Limit": str(getattr(http_request.state, "ratelimit_limit", 60)),
        "X-RateLimit-Remaining": str(
            getattr(http_request.state, "ratelimit_remaining", 60)
        ),
        "X-RateLimit-Reset": str(getattr(http_request.state, "ratelimit_reset", 60)),
    }

    # 处理 input：如果是 ActionInput 对象，转换为 dict
    user_input: Union[str, dict]
    if isinstance(request.input, str):
        user_input = request.input
    else:
        user_input = request.input.model_dump(exclude_none=True)

    # 模型映射
    model_map = {
        ModelType.DEEPSEEK: "deepseek",
        ModelType.CLAUDE: "claude",
    }
    model_key = model_map.get(request.model, "deepseek")

    # 模式映射
    mode_map = {
        ChatMode.AGENT: "strategy",
        ChatMode.CHAT: "chat",
    }
    mode_key = mode_map.get(request.mode, "strategy")

    async def agent_stream():
        """Agent 流式响应生成器"""
        try:
            from app.agents.trading.runner import TradingAgentRunner

            # 使用内存会话管理器（无需 Redis）
            session_manager = get_memory_session_manager()
            runner = TradingAgentRunner(session_manager=session_manager)

            logger.info(f"[Chat API] 开始处理请求: session={session_id}, model={model_key}, mode={mode_key}")

            # 发送开始事件
            yield f"event: step\ndata: {json.dumps({'step': 'processing', 'message': '正在处理请求...'})}\n\n"

            # 调用 Agent 流式处理
            async for event in runner.stream(
                session_id=session_id,
                user_input=user_input,
                wallet_address=request.wallet_address or "",
                model=model_key,  # type: ignore
                mode=mode_key,  # type: ignore
            ):
                if event.type == StreamEventType.TOKEN:
                    # 流式文本
                    yield f"event: token\ndata: {json.dumps({'content': event.data})}\n\n"
                elif event.type == StreamEventType.STEP:
                    # 步骤事件
                    yield f"event: step\ndata: {json.dumps(event.data if isinstance(event.data, dict) else {'step': event.data})}\n\n"
                elif event.type == StreamEventType.CARD:
                    # A2UI 卡片
                    yield f"event: card\ndata: {json.dumps(event.data if isinstance(event.data, dict) else {'card': event.data})}\n\n"
                elif event.type == StreamEventType.TOOL_CALL:
                    # 工具调用
                    yield f"event: tool_call\ndata: {json.dumps(event.data if isinstance(event.data, dict) else {'tool': event.data})}\n\n"
                elif event.type == StreamEventType.END:
                    # 结束事件
                    end_data = event.data if isinstance(event.data, dict) else {}
                    end_data["session_id"] = session_id
                    end_data["status"] = "completed"
                    yield f"event: end\ndata: {json.dumps(end_data)}\n\n"
                elif event.type == StreamEventType.ERROR:
                    # 错误事件
                    error_data = event.data if isinstance(event.data, dict) else {"error": str(event.data)}
                    yield f"event: error\ndata: {json.dumps(error_data)}\n\n"

            # 确保发送结束事件
            yield f"event: end\ndata: {json.dumps({'session_id': session_id, 'status': 'completed'})}\n\n"

        except Exception as e:
            logger.error(f"[Chat API] Agent 执行失败: {e}")
            yield f"event: error\ndata: {json.dumps({'error': str(e)})}\n\n"
            yield f"event: end\ndata: {json.dumps({'session_id': session_id, 'status': 'error'})}\n\n"

    return StreamingResponse(
        agent_stream(),
        media_type="text/event-stream",
        headers=headers,
    )


@router.post("/{session_id}/action", response_model=ApiResponse)
async def execute_action(
    session_id: str,
    action: ActionRequest,
) -> ApiResponse:
    """
    执行 A2UI 卡片动作

    处理用户在 UI 卡片上的交互操作，如：
    - select: 选择策略参数
    - confirm: 确认交易
    - cancel: 取消操作
    - modify: 修改参数
    - submit: 提交表单

    参数:
    - session_id: 会话 ID
    - action: 动作请求，包含动作类型、卡片 ID 和数据

    返回:
    - 动作执行结果
    """
    # TODO: 实现动作执行逻辑
    # 目前返回占位响应
    return ApiResponse(
        success=True,
        message="动作已接收",
        data={
            "session_id": session_id,
            "action": action.action.value,
            "card_id": action.card_id,
            "status": "pending",
        },
    )


@router.get("/session/{session_id}", response_model=ApiResponse)
async def get_session(session_id: str) -> ApiResponse:
    """
    获取会话状态

    返回指定会话的完整状态信息，包括：
    - 消息历史
    - 当前上下文
    - 活跃的 UI 卡片
    - 会话元数据

    参数:
    - session_id: 会话 ID

    返回:
    - 会话状态信息，如果会话不存在则返回 null
    """
    # TODO: 实现会话存储和查询
    # 目前返回占位响应
    return ApiResponse(
        success=True,
        message="会话不存在",
        data=None,
    )


@router.delete("/session/{session_id}", response_model=ApiResponse)
async def delete_session(session_id: str) -> ApiResponse:
    """
    删除会话

    清理指定会话的所有数据，包括：
    - 消息历史
    - 会话状态
    - 缓存数据

    参数:
    - session_id: 会话 ID

    返回:
    - 删除操作结果
    """
    # TODO: 实现会话删除逻辑
    return ApiResponse(
        success=True,
        message="会话已删除",
        data={"session_id": session_id},
    )


@router.get("/sessions", response_model=ApiResponse)
async def list_sessions(
    wallet_address: Optional[str] = None,
    limit: int = 20,
    offset: int = 0,
) -> ApiResponse:
    """
    获取会话列表

    支持按钱包地址筛选，分页返回会话摘要。

    参数:
    - wallet_address: 可选，按钱包地址筛选
    - limit: 返回数量限制
    - offset: 分页偏移量

    返回:
    - 会话列表
    """
    # TODO: 实现会话列表查询
    return ApiResponse(
        success=True,
        message="ok",
        data={
            "sessions": [],
            "total": 0,
            "limit": limit,
            "offset": offset,
        },
    )
