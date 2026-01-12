"""
会话管理模块

提供 Agent 会话的完整生命周期管理，包括：
- 会话状态管理
- 分布式锁（防止并发）
- 对话历史存储
- 任务状态追踪
"""

from app.agent_core.session.manager import (
    SessionLockError,
    SessionManager,
    SessionNotFoundError,
)
from app.agent_core.session.state import (
    Message,
    SessionData,
    SessionStatus,
    TaskState,
    TaskStateStatus,
)

__all__ = [
    # 管理器
    "SessionManager",
    # 异常
    "SessionLockError",
    "SessionNotFoundError",
    # 数据模型
    "SessionData",
    "SessionStatus",
    "TaskState",
    "TaskStateStatus",
    "Message",
]
