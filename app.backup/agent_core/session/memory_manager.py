"""
内存版会话管理器

用于 Redis 不可用时的 fallback，提供与 SessionManager 相同的接口。
注意：内存存储不支持分布式，仅用于开发/测试环境。
"""

import asyncio
import time
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator, Dict, List, Optional

from app.agent_core.session.state import (
    Message,
    SessionData,
    SessionStatus,
    TaskState,
    TaskStateStatus,
)


class InMemorySessionManager:
    """
    内存版会话管理器

    与 SessionManager 接口兼容，但所有数据存储在内存中。
    适用于：
    - 开发环境测试
    - Redis 不可用时的 fallback
    - 单实例部署

    警告：
    - 数据不持久化，重启后丢失
    - 不支持分布式锁
    - 内存使用随会话增加
    """

    def __init__(
        self,
        session_ttl: int = 86400,
        max_history: int = 10,
    ):
        """
        初始化内存会话管理器

        Args:
            session_ttl: 会话 TTL（秒），用于清理
            max_history: 最大历史消息数
        """
        self._sessions: Dict[str, SessionData] = {}
        self._messages: Dict[str, List[Message]] = {}
        self._task_states: Dict[str, TaskState] = {}
        self._locks: Dict[str, bool] = {}
        self._session_ttl = session_ttl
        self._max_history = max_history

    # =========================================================================
    # 会话作用域（上下文管理器）
    # =========================================================================

    @asynccontextmanager
    async def session_scope(
        self,
        session_id: str,
        agent_type: str,
        wallet_address: str = "",
        **context: Any,
    ) -> AsyncIterator[SessionData]:
        """会话作用域上下文管理器"""
        if not await self.acquire_lock(session_id):
            # 内存版本简化处理：等待一小段时间后重试
            await asyncio.sleep(0.1)
            self._locks[session_id] = True

        try:
            session = await self.get_or_create_session(
                session_id, agent_type, wallet_address, **context
            )
            yield session
        finally:
            await self.release_lock(session_id)

    # =========================================================================
    # 会话管理
    # =========================================================================

    async def get_or_create_session(
        self,
        session_id: str,
        agent_type: str,
        wallet_address: Optional[str] = None,
        **context: Any,
    ) -> SessionData:
        """获取或创建会话"""
        if session_id in self._sessions:
            return self._sessions[session_id]

        now = time.time()
        session = SessionData(
            session_id=session_id,
            agent_type=agent_type,
            wallet_address=wallet_address,
            status=SessionStatus.ACTIVE,
            context=context,
            created_at=now,
            updated_at=now,
        )

        self._sessions[session_id] = session
        return session

    async def get_session(self, session_id: str) -> Optional[SessionData]:
        """获取会话数据"""
        return self._sessions.get(session_id)

    async def update_session(
        self,
        session_id: str,
        context: Optional[dict[str, Any]] = None,
        status: Optional[SessionStatus] = None,
    ) -> Optional[SessionData]:
        """更新会话数据"""
        session = self._sessions.get(session_id)
        if session is None:
            return None

        if context:
            session.context.update(context)
        if status:
            session.status = status
        session.updated_at = time.time()

        return session

    async def delete_session(self, session_id: str) -> bool:
        """删除会话及所有相关数据"""
        deleted = False
        if session_id in self._sessions:
            del self._sessions[session_id]
            deleted = True
        if session_id in self._messages:
            del self._messages[session_id]
            deleted = True
        if session_id in self._task_states:
            del self._task_states[session_id]
            deleted = True
        if session_id in self._locks:
            del self._locks[session_id]
        return deleted

    async def session_exists(self, session_id: str) -> bool:
        """检查会话是否存在"""
        return session_id in self._sessions

    # =========================================================================
    # 分布式锁（内存版简化实现）
    # =========================================================================

    async def acquire_lock(self, session_id: str) -> bool:
        """获取会话锁"""
        if self._locks.get(session_id):
            return False
        self._locks[session_id] = True
        return True

    async def release_lock(self, session_id: str) -> bool:
        """释放会话锁"""
        if session_id in self._locks:
            del self._locks[session_id]
            return True
        return False

    async def is_locked(self, session_id: str) -> bool:
        """检查会话是否被锁定"""
        return self._locks.get(session_id, False)

    # =========================================================================
    # 消息历史管理
    # =========================================================================

    async def add_message(self, session_id: str, message: Message) -> int:
        """添加消息到对话历史"""
        if session_id not in self._messages:
            self._messages[session_id] = []

        self._messages[session_id].append(message)

        # 保留最近的消息
        max_messages = self._max_history * 2
        if len(self._messages[session_id]) > max_messages:
            self._messages[session_id] = self._messages[session_id][-max_messages:]

        return len(self._messages[session_id])

    async def get_messages(
        self, session_id: str, limit: Optional[int] = None
    ) -> list[Message]:
        """获取对话历史"""
        messages = self._messages.get(session_id, [])
        effective_limit = limit or self._max_history
        return messages[-effective_limit:]

    async def get_messages_for_llm(
        self, session_id: str, limit: Optional[int] = None
    ) -> list[dict[str, str]]:
        """获取 LLM 格式的对话历史"""
        messages = await self.get_messages(session_id, limit)
        return [msg.to_llm_format() for msg in messages]

    async def clear_messages(self, session_id: str) -> bool:
        """清空对话历史"""
        if session_id in self._messages:
            del self._messages[session_id]
            return True
        return False

    async def save_message_pair(
        self,
        session_id: str,
        user_content: str,
        assistant_content: str,
        metadata: Optional[dict[str, Any]] = None,
    ) -> None:
        """保存一对用户-助手消息"""
        now = time.time()
        await self.add_message(
            session_id, Message(role="user", content=user_content, timestamp=now)
        )
        await self.add_message(
            session_id,
            Message(
                role="assistant",
                content=assistant_content,
                timestamp=now,
                metadata=metadata or {},
            ),
        )

    # =========================================================================
    # 任务状态管理
    # =========================================================================

    async def get_task_state(self, session_id: str) -> Optional[TaskState]:
        """获取任务状态"""
        return self._task_states.get(session_id)

    async def create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: Optional[dict[str, Any]] = None,
        missing_params: Optional[list[str]] = None,
    ) -> TaskState:
        """创建任务状态"""
        now = time.time()
        task = TaskState(
            task_id=session_id,
            intent=intent,
            collected_params=collected_params or {},
            missing_params=missing_params or [],
            status=TaskStateStatus.PENDING,
            created_at=now,
            updated_at=now,
        )

        self._task_states[session_id] = task
        return task

    async def get_or_create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: Optional[dict[str, Any]] = None,
        missing_params: Optional[list[str]] = None,
    ) -> TaskState:
        """获取或创建任务状态"""
        if session_id in self._task_states:
            return self._task_states[session_id]

        return await self.create_task_state(
            session_id, intent, collected_params, missing_params
        )

    async def update_task_state(
        self,
        session_id: str,
        intent: Optional[str] = None,
        intent_confidence: Optional[float] = None,
        is_confirmation: Optional[bool] = None,
        collected_params: Optional[dict[str, Any]] = None,
        missing_params: Optional[list[str]] = None,
        tool_results: Optional[dict[str, Any]] = None,
        status: Optional[TaskStateStatus] = None,
        language: Optional[str] = None,
    ) -> Optional[TaskState]:
        """更新任务状态"""
        task = self._task_states.get(session_id)
        if task is None:
            return None

        if intent is not None:
            task.intent = intent
        if intent_confidence is not None:
            task.intent_confidence = intent_confidence
        if is_confirmation is not None:
            task.is_confirmation = is_confirmation
        if collected_params:
            task.collected_params.update(collected_params)
        if missing_params is not None:
            task.missing_params = missing_params
        if tool_results:
            task.tool_results.update(tool_results)
        if status is not None:
            task.status = status
        if language is not None:
            task.language = language

        task.updated_at = time.time()
        return task

    async def delete_task_state(self, session_id: str) -> bool:
        """删除任务状态"""
        if session_id in self._task_states:
            del self._task_states[session_id]
            return True
        return False

    async def complete_task(self, session_id: str) -> bool:
        """完成任务"""
        await self.delete_task_state(session_id)
        await self.clear_messages(session_id)
        return True

    async def cancel_task(self, session_id: str) -> bool:
        """取消任务"""
        await self.delete_task_state(session_id)
        await self.clear_messages(session_id)
        return True

    async def get_task_context_for_prompt(self, session_id: str) -> str:
        """获取用于注入 Prompt 的任务上下文"""
        task = self._task_states.get(session_id)
        if task is None:
            return ""
        return task.to_prompt_context()


# 全局单例（用于 fallback）
_memory_manager: Optional[InMemorySessionManager] = None


def get_memory_session_manager() -> InMemorySessionManager:
    """获取内存会话管理器单例"""
    global _memory_manager
    if _memory_manager is None:
        _memory_manager = InMemorySessionManager()
    return _memory_manager


__all__ = [
    "InMemorySessionManager",
    "get_memory_session_manager",
]
