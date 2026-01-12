"""SSE 事件系统

定义流式事件类型和序列化函数，用于 Agent 执行过程的实时推送。

事件类型：
- token: 文本 token 流（用于流式输出）
- step: 执行步骤（用于展示进度）
- card: UI 卡片数据（用于渲染交互式组件）
- tool_call: 工具调用（用于展示工具使用）
- tool_result: 工具执行结果
- thought: 思考过程（用于展示推理链）
- end: 流结束
- error: 错误事件
"""

import json
import uuid
from datetime import datetime
from enum import Enum
from typing import Any, Dict, Optional, Union

from pydantic import BaseModel, Field


# ============================================================================
# 事件类型枚举
# ============================================================================


class StreamEventType(str, Enum):
    """流事件类型"""

    TOKEN = "token"  # 文本 token 流
    STEP = "step"  # 执行步骤
    CARD = "card"  # UI 卡片数据
    TOOL_CALL = "tool_call"  # 工具调用
    TOOL_RESULT = "tool_result"  # 工具执行结果
    THOUGHT = "thought"  # 思考过程
    END = "end"  # 流结束
    ERROR = "error"  # 错误事件


# ============================================================================
# 事件数据模型
# ============================================================================


class StreamEvent(BaseModel):
    """流事件

    所有流式推送事件的基础模型。
    """

    id: str = Field(
        default_factory=lambda: str(uuid.uuid4()),
        description="事件唯一 ID",
    )
    type: StreamEventType = Field(description="事件类型")
    data: Union[str, Dict[str, Any]] = Field(description="事件数据")
    agent_name: Optional[str] = Field(
        default=None,
        description="产生事件的 Agent 名称",
    )
    step_id: Optional[str] = Field(
        default=None,
        description="关联的步骤 ID",
    )
    timestamp: datetime = Field(
        default_factory=datetime.now,
        description="事件时间戳",
    )

    class Config:
        """Pydantic 配置"""

        json_encoders = {
            datetime: lambda v: v.isoformat(),
        }


# ============================================================================
# 事件创建工厂函数
# ============================================================================


def create_token_event(
    token: str,
    agent_name: Optional[str] = None,
    step_id: Optional[str] = None,
) -> StreamEvent:
    """创建 token 事件

    Args:
        token: 文本片段
        agent_name: Agent 名称
        step_id: 步骤 ID

    Returns:
        StreamEvent 实例
    """
    return StreamEvent(
        type=StreamEventType.TOKEN,
        data=token,
        agent_name=agent_name,
        step_id=step_id,
    )


def create_step_event(
    action: str,
    step_id: Optional[str] = None,
    agent_name: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> StreamEvent:
    """创建步骤事件

    Args:
        action: 动作描述
        step_id: 步骤 ID
        agent_name: Agent 名称
        metadata: 附加元数据

    Returns:
        StreamEvent 实例
    """
    data = {
        "action": action,
        "step_id": step_id or str(uuid.uuid4()),
    }
    if metadata:
        data["metadata"] = metadata

    return StreamEvent(
        type=StreamEventType.STEP,
        data=data,
        agent_name=agent_name,
        step_id=data["step_id"],
    )


def create_card_event(
    card_type: str,
    card_data: Dict[str, Any],
    agent_name: Optional[str] = None,
    step_id: Optional[str] = None,
) -> StreamEvent:
    """创建 UI 卡片事件

    Args:
        card_type: 卡片类型 (如 "strategy", "chart", "alert")
        card_data: 卡片数据
        agent_name: Agent 名称
        step_id: 步骤 ID

    Returns:
        StreamEvent 实例
    """
    return StreamEvent(
        type=StreamEventType.CARD,
        data={
            "card_type": card_type,
            "card_data": card_data,
        },
        agent_name=agent_name,
        step_id=step_id,
    )


def create_tool_call_event(
    tool_name: str,
    arguments: Dict[str, Any],
    call_id: Optional[str] = None,
    agent_name: Optional[str] = None,
    step_id: Optional[str] = None,
) -> StreamEvent:
    """创建工具调用事件

    Args:
        tool_name: 工具名称
        arguments: 调用参数
        call_id: 调用 ID
        agent_name: Agent 名称
        step_id: 步骤 ID

    Returns:
        StreamEvent 实例
    """
    return StreamEvent(
        type=StreamEventType.TOOL_CALL,
        data={
            "call_id": call_id or str(uuid.uuid4()),
            "tool_name": tool_name,
            "arguments": arguments,
        },
        agent_name=agent_name,
        step_id=step_id,
    )


def create_tool_result_event(
    call_id: str,
    result: Any,
    success: bool = True,
    error: Optional[str] = None,
    agent_name: Optional[str] = None,
    step_id: Optional[str] = None,
) -> StreamEvent:
    """创建工具结果事件

    Args:
        call_id: 调用 ID
        result: 执行结果
        success: 是否成功
        error: 错误信息
        agent_name: Agent 名称
        step_id: 步骤 ID

    Returns:
        StreamEvent 实例
    """
    return StreamEvent(
        type=StreamEventType.TOOL_RESULT,
        data={
            "call_id": call_id,
            "result": result,
            "success": success,
            "error": error,
        },
        agent_name=agent_name,
        step_id=step_id,
    )


def create_thought_event(
    thought: str,
    agent_name: Optional[str] = None,
    step_id: Optional[str] = None,
) -> StreamEvent:
    """创建思考过程事件

    Args:
        thought: 思考内容
        agent_name: Agent 名称
        step_id: 步骤 ID

    Returns:
        StreamEvent 实例
    """
    return StreamEvent(
        type=StreamEventType.THOUGHT,
        data={"thought": thought},
        agent_name=agent_name,
        step_id=step_id,
    )


def create_end_event(
    output: Optional[str] = None,
    agent_name: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> StreamEvent:
    """创建结束事件

    Args:
        output: 最终输出
        agent_name: Agent 名称
        metadata: 附加元数据

    Returns:
        StreamEvent 实例
    """
    data: Dict[str, Any] = {"finished": True}
    if output:
        data["output"] = output
    if metadata:
        data["metadata"] = metadata

    return StreamEvent(
        type=StreamEventType.END,
        data=data,
        agent_name=agent_name,
    )


def create_error_event(
    error: str,
    error_code: Optional[str] = None,
    agent_name: Optional[str] = None,
    step_id: Optional[str] = None,
    recoverable: bool = False,
) -> StreamEvent:
    """创建错误事件

    Args:
        error: 错误信息
        error_code: 错误代码
        agent_name: Agent 名称
        step_id: 步骤 ID
        recoverable: 是否可恢复

    Returns:
        StreamEvent 实例
    """
    return StreamEvent(
        type=StreamEventType.ERROR,
        data={
            "error": error,
            "error_code": error_code,
            "recoverable": recoverable,
        },
        agent_name=agent_name,
        step_id=step_id,
    )


# ============================================================================
# 序列化函数
# ============================================================================


def serialize_event(event: StreamEvent) -> Dict[str, Any]:
    """序列化事件为字典

    Args:
        event: StreamEvent 实例

    Returns:
        事件字典
    """
    return {
        "id": event.id,
        "type": event.type.value,
        "data": event.data,
        "agent": event.agent_name,
        "step_id": event.step_id,
        "timestamp": event.timestamp.isoformat(),
    }


def serialize_event_sse(event: StreamEvent) -> str:
    """序列化事件为 SSE 格式

    Args:
        event: StreamEvent 实例

    Returns:
        SSE 格式字符串

    示例输出：
        id: 123e4567-e89b-12d3-a456-426614174000
        event: token
        data: {"type": "token", "data": "Hello", "timestamp": "2024-01-01T00:00:00"}
    """
    event_dict = serialize_event(event)
    json_data = json.dumps(event_dict, ensure_ascii=False)

    # 构建 SSE 格式
    lines = [
        f"id: {event.id}",
        f"event: {event.type.value}",
        f"data: {json_data}",
        "",  # SSE 要求空行结尾
    ]
    return "\n".join(lines) + "\n"


def parse_event(data: str) -> Optional[StreamEvent]:
    """解析事件字符串

    Args:
        data: JSON 格式事件字符串

    Returns:
        StreamEvent 实例，解析失败返回 None
    """
    try:
        event_dict = json.loads(data)
        return StreamEvent(
            id=event_dict.get("id", str(uuid.uuid4())),
            type=StreamEventType(event_dict["type"]),
            data=event_dict["data"],
            agent_name=event_dict.get("agent"),
            step_id=event_dict.get("step_id"),
            timestamp=datetime.fromisoformat(event_dict["timestamp"])
            if "timestamp" in event_dict
            else datetime.now(),
        )
    except (json.JSONDecodeError, KeyError, ValueError) as e:
        import logging

        logger = logging.getLogger(__name__)
        logger.warning(f"事件解析失败: {e}")
        return None


# ============================================================================
# 辅助函数
# ============================================================================


def event_to_json(event: StreamEvent) -> str:
    """将事件转换为 JSON 字符串

    Args:
        event: StreamEvent 实例

    Returns:
        JSON 字符串
    """
    return json.dumps(serialize_event(event), ensure_ascii=False)


def create_event_stream_header() -> Dict[str, str]:
    """创建 SSE 响应头

    Returns:
        HTTP 响应头字典
    """
    return {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        "Connection": "keep-alive",
        "X-Accel-Buffering": "no",  # Nginx 禁用缓冲
    }


# ============================================================================
# 导出
# ============================================================================

__all__ = [
    "StreamEventType",
    "StreamEvent",
    "create_token_event",
    "create_step_event",
    "create_card_event",
    "create_tool_call_event",
    "create_tool_result_event",
    "create_thought_event",
    "create_end_event",
    "create_error_event",
    "serialize_event",
    "serialize_event_sse",
    "parse_event",
    "event_to_json",
    "create_event_stream_header",
]
