"""
会话状态数据模型

定义会话管理所需的所有数据模型，包括会话状态、任务状态和消息。
"""

import time
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, Field


class SessionStatus(str, Enum):
    """会话状态枚举"""

    ACTIVE = "active"  # 活跃会话
    EXPIRED = "expired"  # 已过期
    CLOSED = "closed"  # 已关闭


class TaskStateStatus(str, Enum):
    """任务状态枚举"""

    PENDING = "pending"  # 待处理 - 等待收集参数
    CONFIRMING = "confirming"  # 确认中 - 等待用户确认
    EXECUTING = "executing"  # 执行中 - 正在执行操作
    COMPLETED = "completed"  # 已完成
    CANCELLED = "cancelled"  # 已取消


class TaskState(BaseModel):
    """
    任务状态 - 跟踪 Agent 的任务进度

    用于多轮对话中的参数收集和状态管理。
    当用户发起一个需要多个参数的操作时（如下单），
    任务状态会跟踪已收集和缺失的参数。
    """

    task_id: str = Field(default="", description="任务 ID，通常与 session_id 相同")
    intent: Optional[str] = Field(default=None, description="识别的用户意图")
    intent_confidence: float = Field(
        default=0.0, ge=0.0, le=1.0, description="意图置信度"
    )
    collected_params: dict[str, Any] = Field(
        default_factory=dict, description="已收集的参数"
    )
    missing_params: list[str] = Field(default_factory=list, description="缺失的参数列表")
    tool_results: dict[str, Any] = Field(
        default_factory=dict, description="工具调用结果缓存"
    )
    is_confirmation: bool = Field(
        default=False, description="当前是否处于确认阶段"
    )
    status: TaskStateStatus = Field(
        default=TaskStateStatus.PENDING, description="任务状态"
    )
    language: str = Field(default="zh", description="用户语言偏好")
    created_at: float = Field(default_factory=time.time, description="创建时间戳")
    updated_at: float = Field(default_factory=time.time, description="更新时间戳")

    def to_dict(self) -> dict[str, Any]:
        """转换为字典"""
        return {
            "task_id": self.task_id,
            "intent": self.intent,
            "intent_confidence": self.intent_confidence,
            "collected_params": self.collected_params,
            "missing_params": self.missing_params,
            "tool_results": self.tool_results,
            "is_confirmation": self.is_confirmation,
            "status": self.status.value,
            "language": self.language,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "TaskState":
        """从字典创建实例"""
        if "status" in data and isinstance(data["status"], str):
            data["status"] = TaskStateStatus(data["status"])
        return cls(**data)

    def to_prompt_context(self) -> str:
        """
        生成用于注入 Prompt 的上下文字符串

        Returns:
            格式化的上下文信息
        """
        lines = []

        if self.intent:
            lines.append(f"当前意图: {self.intent} (置信度: {self.intent_confidence:.2f})")

        if self.collected_params:
            params_str = ", ".join(
                f"{k}={v}" for k, v in self.collected_params.items()
            )
            lines.append(f"已收集参数: {params_str}")

        if self.missing_params:
            lines.append(f"缺失参数: {', '.join(self.missing_params)}")

        if self.is_confirmation:
            lines.append("状态: 等待用户确认")

        return "\n".join(lines)


class SessionData(BaseModel):
    """
    会话数据

    存储会话的元数据和上下文信息。
    """

    session_id: str = Field(description="会话唯一标识")
    agent_type: str = Field(description="Agent 类型标识")
    wallet_address: Optional[str] = Field(default=None, description="关联的钱包地址")
    status: SessionStatus = Field(
        default=SessionStatus.ACTIVE, description="会话状态"
    )
    context: dict[str, Any] = Field(
        default_factory=dict, description="会话上下文数据"
    )
    task_state: Optional[TaskState] = Field(
        default=None, description="当前任务状态"
    )
    created_at: float = Field(default_factory=time.time, description="创建时间戳")
    updated_at: float = Field(default_factory=time.time, description="更新时间戳")

    def to_dict(self) -> dict[str, Any]:
        """转换为字典"""
        return {
            "session_id": self.session_id,
            "agent_type": self.agent_type,
            "wallet_address": self.wallet_address,
            "status": self.status.value,
            "context": self.context,
            "task_state": self.task_state.to_dict() if self.task_state else None,
            "created_at": self.created_at,
            "updated_at": self.updated_at,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "SessionData":
        """从字典创建实例"""
        if "status" in data and isinstance(data["status"], str):
            data["status"] = SessionStatus(data["status"])
        if data.get("task_state") and isinstance(data["task_state"], dict):
            data["task_state"] = TaskState.from_dict(data["task_state"])
        return cls(**data)


class Message(BaseModel):
    """
    对话消息

    表示一条对话消息，支持 user、assistant、system 三种角色。
    """

    role: str = Field(description="消息角色: user | assistant | system")
    content: str = Field(description="消息内容")
    timestamp: float = Field(default_factory=time.time, description="消息时间戳")
    metadata: dict[str, Any] = Field(
        default_factory=dict, description="消息元数据"
    )

    def to_dict(self) -> dict[str, Any]:
        """转换为字典"""
        return {
            "role": self.role,
            "content": self.content,
            "timestamp": self.timestamp,
            "metadata": self.metadata,
        }

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "Message":
        """从字典创建实例"""
        return cls(**data)

    def to_llm_format(self) -> dict[str, str]:
        """转换为 LLM API 格式"""
        return {"role": self.role, "content": self.content}


__all__ = [
    "SessionStatus",
    "TaskStateStatus",
    "TaskState",
    "SessionData",
    "Message",
]
