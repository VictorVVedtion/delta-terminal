"""
Agent 会话存储

基于 Redis 的会话状态和对话历史存储，支持：
- 会话元数据管理
- 对话历史（上下文记忆）
- 任务状态（策略模式）
- 分布式锁（防止并发）
- TTL 自动过期
"""

import json
import time
from typing import Any

from redis import asyncio as aioredis

from app.core.logging import logger
from app.db.models import Message, SessionData, TaskState
from app.db.redis import get_redis
from app.db.redis_keys import RedisKeyBuilder, redis_keys

# 重新导出模型类，保持向后兼容
__all__ = [
    "Message",
    "SessionData",
    "TaskState",
    "SessionStore",
    "get_session_store",
]


class SessionStore:
    """
    Agent 会话存储

    提供会话状态和对话历史的 Redis 存储操作。

    Example:
        store = SessionStore()
        await store.create_session("sess-123", "trading", "0x...")
        await store.add_message("sess-123", Message(role="user", content="..."))
        messages = await store.get_history("sess-123")
    """

    def __init__(
        self,
        keys: RedisKeyBuilder | None = None,
        max_history_length: int = 100,
    ):
        self._keys = keys or redis_keys
        self._max_history_length = max_history_length

    @property
    def _redis(self) -> aioredis.Redis:
        return get_redis()

    # =========================================================================
    # 会话管理
    # =========================================================================

    async def create_session(
        self,
        session_id: str,
        agent_type: str,
        wallet_address: str,
        initial_context: dict[str, Any] | None = None,
    ) -> SessionData:
        """创建新会话"""
        session = SessionData(
            session_id=session_id,
            agent_type=agent_type,
            wallet_address=wallet_address,
            context=initial_context or {},
        )

        session_key = self._keys.agent_session(session_id)
        await self._redis.set(
            session_key,
            json.dumps(session.to_dict()),
            ex=self._keys.SESSION_TTL,
        )

        logger.info(
            "[SessionStore] Session created",
            session_id=session_id,
            agent_type=agent_type,
        )
        return session

    async def get_session(self, session_id: str) -> SessionData | None:
        """获取会话数据"""
        session_key = self._keys.agent_session(session_id)
        data = await self._redis.get(session_key)
        if data is None:
            return None
        return SessionData.from_dict(json.loads(data))

    async def update_session(
        self,
        session_id: str,
        context: dict[str, Any] | None = None,
        status: str | None = None,
    ) -> bool:
        """更新会话数据"""
        session = await self.get_session(session_id)
        if session is None:
            return False

        if context:
            session.context.update(context)
        if status:
            session.status = status
        session.updated_at = time.time()

        session_key = self._keys.agent_session(session_id)
        await self._redis.set(
            session_key,
            json.dumps(session.to_dict()),
            ex=self._keys.SESSION_TTL,
        )
        return True

    async def delete_session(self, session_id: str) -> bool:
        """删除会话及相关数据"""
        session = await self.get_session(session_id)
        if session is None:
            return False

        session_key = self._keys.agent_session(session_id)
        history_key = self._keys.agent_history(session_id)
        task_key = self._keys.agent_task_state(session_id)

        await self._redis.delete(session_key, history_key, task_key)
        logger.info("[SessionStore] Session deleted", session_id=session_id)
        return True

    async def session_exists(self, session_id: str) -> bool:
        """检查会话是否存在"""
        session_key = self._keys.agent_session(session_id)
        return await self._redis.exists(session_key) > 0

    async def refresh_session_ttl(self, session_id: str) -> bool:
        """刷新会话和历史的 TTL"""
        session_key = self._keys.agent_session(session_id)
        history_key = self._keys.agent_history(session_id)
        task_key = self._keys.agent_task_state(session_id)

        pipe = self._redis.pipeline()
        pipe.expire(session_key, self._keys.SESSION_TTL)
        pipe.expire(history_key, self._keys.HISTORY_TTL)
        pipe.expire(task_key, self._keys.TASK_STATE_TTL)
        results = await pipe.execute()

        return any(results)

    # =========================================================================
    # 对话历史
    # =========================================================================

    async def add_message(self, session_id: str, message: Message) -> int:
        """添加消息到对话历史"""
        history_key = self._keys.agent_history(session_id)

        pipe = self._redis.pipeline()
        pipe.rpush(history_key, json.dumps(message.to_dict()))
        pipe.ltrim(history_key, -self._max_history_length, -1)
        pipe.expire(history_key, self._keys.HISTORY_TTL)

        results = await pipe.execute()
        return results[0]

    async def get_history(
        self,
        session_id: str,
        limit: int | None = None,
    ) -> list[Message]:
        """获取对话历史"""
        history_key = self._keys.agent_history(session_id)

        if limit:
            data = await self._redis.lrange(history_key, -limit, -1)
        else:
            data = await self._redis.lrange(history_key, 0, -1)

        messages = []
        for item in data:
            try:
                msg_dict = json.loads(item)
                messages.append(Message.from_dict(msg_dict))
            except (json.JSONDecodeError, TypeError) as e:
                logger.warning("[SessionStore] Failed to parse message", error=str(e))
                continue

        return messages

    async def clear_history(self, session_id: str) -> bool:
        """清空对话历史"""
        history_key = self._keys.agent_history(session_id)
        result = await self._redis.delete(history_key)
        return result > 0

    # =========================================================================
    # 任务状态 (策略模式)
    # =========================================================================

    async def create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: dict[str, Any] | None = None,
        missing_params: list[str] | None = None,
    ) -> TaskState:
        """创建任务状态"""
        task = TaskState(
            task_id=session_id,
            intent=intent,
            collected_params=collected_params or {},
            missing_params=missing_params or [],
        )

        task_key = self._keys.agent_task_state(session_id)
        await self._redis.set(
            task_key,
            json.dumps(task.to_dict()),
            ex=self._keys.TASK_STATE_TTL,
        )

        logger.info(
            "[SessionStore] Task state created",
            session_id=session_id,
            intent=intent,
        )
        return task

    async def get_task_state(self, session_id: str) -> TaskState | None:
        """获取任务状态"""
        task_key = self._keys.agent_task_state(session_id)
        data = await self._redis.get(task_key)
        if data is None:
            return None
        return TaskState.from_dict(json.loads(data))

    async def update_task_state(
        self,
        session_id: str,
        intent: str | None = None,
        intent_confidence: float | None = None,
        is_confirmation: bool | None = None,
        collected_params: dict[str, Any] | None = None,
        missing_params: list[str] | None = None,
        tool_results: dict[str, Any] | None = None,
        status: str | None = None,
        language: str | None = None,
    ) -> TaskState | None:
        """更新任务状态"""
        task = await self.get_task_state(session_id)
        if task is None:
            return None

        # 更新字段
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

        task_key = self._keys.agent_task_state(session_id)
        await self._redis.set(
            task_key,
            json.dumps(task.to_dict()),
            ex=self._keys.TASK_STATE_TTL,
        )
        return task

    async def delete_task_state(self, session_id: str) -> bool:
        """删除任务状态"""
        task_key = self._keys.agent_task_state(session_id)
        result = await self._redis.delete(task_key)
        if result > 0:
            logger.info("[SessionStore] Task state deleted", session_id=session_id)
        return result > 0

    async def get_or_create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: dict[str, Any] | None = None,
        missing_params: list[str] | None = None,
    ) -> TaskState:
        """获取或创建任务状态"""
        task = await self.get_task_state(session_id)
        if task is not None:
            return task

        return await self.create_task_state(
            session_id,
            intent=intent,
            collected_params=collected_params,
            missing_params=missing_params,
        )

    # =========================================================================
    # 分布式锁
    # =========================================================================

    async def acquire_lock(self, session_id: str, timeout: int = 30) -> bool:
        """获取会话锁（防止并发处理）"""
        lock_key = self._keys.agent_lock(session_id)
        result = await self._redis.set(lock_key, "1", nx=True, ex=timeout)
        return result is True

    async def release_lock(self, session_id: str) -> bool:
        """释放会话锁"""
        lock_key = self._keys.agent_lock(session_id)
        result = await self._redis.delete(lock_key)
        return result > 0

    async def is_locked(self, session_id: str) -> bool:
        """检查会话是否被锁定"""
        lock_key = self._keys.agent_lock(session_id)
        return await self._redis.exists(lock_key) > 0


# =============================================================================
# 全局实例
# =============================================================================

_session_store: SessionStore | None = None


def get_session_store() -> SessionStore:
    """获取会话存储实例"""
    global _session_store
    if _session_store is None:
        _session_store = SessionStore()
    return _session_store
