"""SSE 流式响应辅助工具

提供 Server-Sent Events (SSE) 流式响应的核心功能:
- SSE 格式化
- 流式响应创建
- 事件类型处理

SSE 格式规范:
```
event: <event_type>
data: <json_data>
id: <optional_id>
retry: <optional_retry_ms>

```
"""

import json
from typing import Any, AsyncGenerator, Optional

from fastapi.responses import StreamingResponse

# SSE 响应头
SSE_HEADERS = {
    "Cache-Control": "no-cache",
    "Connection": "keep-alive",
    "Content-Type": "text/event-stream",
    "X-Accel-Buffering": "no",  # 禁用 Nginx 缓冲
}


def create_sse_event(
    event_type: str,
    data: Any,
    event_id: Optional[str] = None,
    retry: Optional[int] = None,
) -> str:
    """
    创建 SSE 格式事件字符串

    参数:
    - event_type: 事件类型 (token, step, card, tool_call, tool_result, thought, end, error)
    - data: 事件数据 (将被 JSON 序列化)
    - event_id: 可选的事件 ID (用于客户端恢复)
    - retry: 可选的重连等待时间 (毫秒)

    返回:
    - SSE 格式的字符串

    示例:
    >>> create_sse_event("token", {"content": "Hello"})
    'event: token\\ndata: {"content": "Hello"}\\n\\n'
    """
    lines = []

    # 添加事件类型
    lines.append(f"event: {event_type}")

    # 添加事件 ID (如果提供)
    if event_id is not None:
        lines.append(f"id: {event_id}")

    # 添加重试时间 (如果提供)
    if retry is not None:
        lines.append(f"retry: {retry}")

    # 添加数据 (JSON 序列化)
    if isinstance(data, str):
        json_data = json.dumps({"content": data}, ensure_ascii=False)
    elif isinstance(data, dict):
        json_data = json.dumps(data, ensure_ascii=False)
    else:
        json_data = json.dumps(data, ensure_ascii=False, default=str)

    lines.append(f"data: {json_data}")

    # SSE 规范要求以双换行符结尾
    return "\n".join(lines) + "\n\n"


async def sse_stream(
    generator: AsyncGenerator[dict, None],
    event_type_key: str = "type",
    data_key: str = "data",
) -> AsyncGenerator[str, None]:
    """
    将事件生成器转换为 SSE 格式流

    参数:
    - generator: 异步事件生成器，产生字典格式事件
    - event_type_key: 字典中事件类型的键名 (默认 "type")
    - data_key: 字典中数据的键名 (默认 "data")

    生成器输入格式:
    ```python
    {
        "type": "token",  # 事件类型
        "data": {"content": "..."},  # 事件数据
        "id": "optional_id",  # 可选事件 ID
    }
    ```

    示例:
    ```python
    async def my_generator():
        yield {"type": "token", "data": {"content": "Hello"}}
        yield {"type": "token", "data": {"content": " World"}}
        yield {"type": "end", "data": {"status": "completed"}}

    async for sse_event in sse_stream(my_generator()):
        print(sse_event)
    ```
    """
    async for event in generator:
        # 提取事件类型
        event_type = event.get(event_type_key, "message")

        # 提取数据 (如果没有 data_key，使用整个事件作为数据)
        if data_key in event:
            data = event[data_key]
        else:
            # 移除类型字段，其余作为数据
            data = {k: v for k, v in event.items() if k != event_type_key}

        # 提取可选字段
        event_id = event.get("id")
        retry = event.get("retry")

        yield create_sse_event(event_type, data, event_id, retry)


def create_sse_response(
    generator: AsyncGenerator,
    headers: Optional[dict] = None,
) -> StreamingResponse:
    """
    创建 SSE StreamingResponse

    参数:
    - generator: SSE 字符串生成器 (已格式化的 SSE 事件)
    - headers: 额外的响应头

    返回:
    - FastAPI StreamingResponse 对象

    示例:
    ```python
    @router.post("/chat/stream")
    async def chat_stream(request: ChatRequest) -> StreamingResponse:
        async def event_generator():
            yield {"type": "token", "data": {"content": "Hello"}}
            yield {"type": "end", "data": {"status": "completed"}}

        return create_sse_response(sse_stream(event_generator()))
    ```
    """
    response_headers = {**SSE_HEADERS}
    if headers:
        response_headers.update(headers)

    return StreamingResponse(
        generator,
        media_type="text/event-stream",
        headers=response_headers,
    )


# =============================================================================
# 事件工厂函数
# =============================================================================


def token_event(content: str) -> dict:
    """创建 token 事件"""
    return {"type": "token", "data": {"content": content}}


def step_event(step: str, message: str, details: Optional[dict] = None) -> dict:
    """创建步骤事件"""
    data = {"step": step, "message": message}
    if details:
        data["details"] = details
    return {"type": "step", "data": data}


def card_event(card_type: str, card_data: dict, card_id: Optional[str] = None) -> dict:
    """创建 UI 卡片事件"""
    import uuid

    data = {
        "card_id": card_id or str(uuid.uuid4()),
        "card_type": card_type,
        "data": card_data,
    }
    return {"type": "card", "data": data}


def tool_call_event(tool_name: str, arguments: dict, call_id: str) -> dict:
    """创建工具调用事件"""
    return {
        "type": "tool_call",
        "data": {
            "call_id": call_id,
            "tool": tool_name,
            "arguments": arguments,
        },
    }


def tool_result_event(call_id: str, result: Any, error: Optional[str] = None) -> dict:
    """创建工具结果事件"""
    data = {"call_id": call_id, "result": result}
    if error:
        data["error"] = error
    return {"type": "tool_result", "data": data}


def thought_event(thought: str) -> dict:
    """创建思考过程事件"""
    return {"type": "thought", "data": {"content": thought}}


def end_event(session_id: str, status: str = "completed", metadata: Optional[dict] = None) -> dict:
    """创建结束事件"""
    data = {"session_id": session_id, "status": status}
    if metadata:
        data["metadata"] = metadata
    return {"type": "end", "data": data}


def error_event(code: str, message: str, details: Optional[dict] = None) -> dict:
    """创建错误事件"""
    data = {"code": code, "message": message}
    if details:
        data["details"] = details
    return {"type": "error", "data": data}


# =============================================================================
# 导出
# =============================================================================

__all__ = [
    # 常量
    "SSE_HEADERS",
    # 核心函数
    "create_sse_event",
    "sse_stream",
    "create_sse_response",
    # 事件工厂
    "token_event",
    "step_event",
    "card_event",
    "tool_call_event",
    "tool_result_event",
    "thought_event",
    "end_event",
    "error_event",
]
