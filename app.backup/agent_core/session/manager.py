"""
会话管理器

封装 Redis 会话存储的操作，提供统一的会话生命周期管理。
支持分布式锁、会话状态管理、对话历史和任务状态追踪。
"""

import json
import time
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator, Optional

from redis import asyncio as aioredis

from app.agent_core.session.state import (
    Message,
    SessionData,
    SessionStatus,
    TaskState,
    TaskStateStatus,
)
from app.db.redis.keys import RedisKeyBuilder


class SessionLockError(Exception):
    """会话锁定错误 - 并发访问冲突"""

    pass


class SessionNotFoundError(Exception):
    """会话不存在错误"""

    pass


class SessionManager:
    """
    会话管理器 - 管理 Agent 会话生命周期

    提供：
    - 分布式锁管理（防止并发处理）
    - 会话生命周期（创建、更新、删除）
    - 历史消息管理
    - 任务状态追踪

    Example:
        manager = SessionManager(redis_client)
        async with manager.session_scope(session_id, "trading", wallet_address):
            messages = await manager.get_messages(session_id)
            # ... 处理逻辑
            await manager.add_message(session_id, user_msg)
            await manager.add_message(session_id, assistant_msg)
    """

    def __init__(
        self,
        redis_client: aioredis.Redis,
        keys: Optional[RedisKeyBuilder] = None,
        lock_timeout: int = 30,
        session_ttl: int = 86400,
        max_history: int = 10,
    ):
        """
        初始化会话管理器

        Args:
            redis_client: Redis 异步客户端
            keys: Redis Key 构建器
            lock_timeout: 分布式锁超时时间（秒）
            session_ttl: 会话 TTL（秒），默认 24 小时
            max_history: 最大历史消息数
        """
        self._redis = redis_client
        self._keys = keys or RedisKeyBuilder()
        self._lock_timeout = lock_timeout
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
        """
        会话作用域上下文管理器

        获取锁 -> 确保会话存在 -> 执行业务逻辑 -> 刷新 TTL -> 释放锁

        Args:
            session_id: 会话 ID
            agent_type: Agent 类型
            wallet_address: 钱包地址
            **context: 初始上下文数据

        Yields:
            SessionData: 会话数据

        Raises:
            SessionLockError: 无法获取会话锁
        """
        if not await self.acquire_lock(session_id):
            raise SessionLockError(f"Session {session_id} is being processed")

        try:
            session = await self.get_or_create_session(
                session_id, agent_type, wallet_address, **context
            )
            yield session
            await self._refresh_ttl(session_id)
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
        """
        获取或创建会话

        Args:
            session_id: 会话 ID
            agent_type: Agent 类型
            wallet_address: 钱包地址
            **context: 初始上下文数据

        Returns:
            SessionData: 会话数据
        """
        session = await self.get_session(session_id)
        if session is not None:
            return session

        # 创建新会话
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

        session_key = self._keys.agent_session(session_id)
        await self._redis.set(
            session_key,
            json.dumps(session.to_dict()),
            ex=self._session_ttl,
        )

        return session

    async def get_session(self, session_id: str) -> Optional[SessionData]:
        """
        获取会话数据

        Args:
            session_id: 会话 ID

        Returns:
            SessionData 或 None
        """
        session_key = self._keys.agent_session(session_id)
        data = await self._redis.get(session_key)
        if data is None:
            return None
        return SessionData.from_dict(json.loads(data))

    async def update_session(
        self,
        session_id: str,
        context: Optional[dict[str, Any]] = None,
        status: Optional[SessionStatus] = None,
    ) -> Optional[SessionData]:
        """
        更新会话数据

        Args:
            session_id: 会话 ID
            context: 要合并的上下文数据
            status: 新状态

        Returns:
            更新后的 SessionData 或 None（会话不存在）
        """
        session = await self.get_session(session_id)
        if session is None:
            return None

        if context:
            session.context.update(context)
        if status:
            session.status = status
        session.updated_at = time.time()

        session_key = self._keys.agent_session(session_id)
        await self._redis.set(
            session_key,
            json.dumps(session.to_dict()),
            ex=self._session_ttl,
        )
        return session

    async def delete_session(self, session_id: str) -> bool:
        """
        删除会话及所有相关数据

        Args:
            session_id: 会话 ID

        Returns:
            是否成功删除
        """
        session_key = self._keys.agent_session(session_id)
        history_key = self._keys.agent_history(session_id)
        task_key = self._keys.agent_task_state(session_id)
        lock_key = self._keys.agent_lock(session_id)

        result = await self._redis.delete(
            session_key, history_key, task_key, lock_key
        )
        return result > 0

    async def session_exists(self, session_id: str) -> bool:
        """检查会话是否存在"""
        session_key = self._keys.agent_session(session_id)
        return await self._redis.exists(session_key) > 0

    async def _refresh_ttl(self, session_id: str) -> bool:
        """刷新会话及相关数据的 TTL"""
        session_key = self._keys.agent_session(session_id)
        history_key = self._keys.agent_history(session_id)
        task_key = self._keys.agent_task_state(session_id)

        pipe = self._redis.pipeline()
        pipe.expire(session_key, self._session_ttl)
        pipe.expire(history_key, self._session_ttl)
        pipe.expire(task_key, self._keys.TASK_STATE_TTL)
        results = await pipe.execute()

        return any(results)

    # =========================================================================
    # 分布式锁
    # =========================================================================

    async def acquire_lock(self, session_id: str) -> bool:
        """
        获取会话锁（防止并发处理）

        Args:
            session_id: 会话 ID

        Returns:
            是否成功获取锁
        """
        lock_key = self._keys.agent_lock(session_id)
        result = await self._redis.set(
            lock_key, "1", nx=True, ex=self._lock_timeout
        )
        return result is True

    async def release_lock(self, session_id: str) -> bool:
        """
        释放会话锁

        Args:
            session_id: 会话 ID

        Returns:
            是否成功释放
        """
        lock_key = self._keys.agent_lock(session_id)
        result = await self._redis.delete(lock_key)
        return result > 0

    async def is_locked(self, session_id: str) -> bool:
        """检查会话是否被锁定"""
        lock_key = self._keys.agent_lock(session_id)
        return await self._redis.exists(lock_key) > 0

    # =========================================================================
    # 消息历史管理
    # =========================================================================

    async def add_message(self, session_id: str, message: Message) -> int:
        """
        添加消息到对话历史

        Args:
            session_id: 会话 ID
            message: 消息对象

        Returns:
            历史消息总数
        """
        history_key = self._keys.agent_history(session_id)

        pipe = self._redis.pipeline()
        pipe.rpush(history_key, json.dumps(message.to_dict()))
        pipe.ltrim(history_key, -self._max_history * 2, -1)  # 保留最近的消息对
        pipe.expire(history_key, self._session_ttl)

        results = await pipe.execute()
        return results[0]

    async def get_messages(
        self, session_id: str, limit: Optional[int] = None
    ) -> list[Message]:
        """
        获取对话历史

        Args:
            session_id: 会话 ID
            limit: 返回的最大消息数

        Returns:
            消息列表
        """
        history_key = self._keys.agent_history(session_id)
        effective_limit = limit or self._max_history

        data = await self._redis.lrange(history_key, -effective_limit, -1)

        messages = []
        for item in data:
            try:
                msg_dict = json.loads(item)
                messages.append(Message.from_dict(msg_dict))
            except (json.JSONDecodeError, TypeError):
                continue

        return messages

    async def get_messages_for_llm(
        self, session_id: str, limit: Optional[int] = None
    ) -> list[dict[str, str]]:
        """
        获取 LLM 格式的对话历史

        Args:
            session_id: 会话 ID
            limit: 返回的最大消息数

        Returns:
            LLM 格式的消息列表 [{"role": "...", "content": "..."}]
        """
        messages = await self.get_messages(session_id, limit)
        return [msg.to_llm_format() for msg in messages]

    async def clear_messages(self, session_id: str) -> bool:
        """
        清空对话历史

        Args:
            session_id: 会话 ID

        Returns:
            是否成功
        """
        history_key = self._keys.agent_history(session_id)
        result = await self._redis.delete(history_key)
        return result > 0

    async def save_message_pair(
        self,
        session_id: str,
        user_content: str,
        assistant_content: str,
        metadata: Optional[dict[str, Any]] = None,
    ) -> None:
        """
        保存一对用户-助手消息

        Args:
            session_id: 会话 ID
            user_content: 用户消息内容
            assistant_content: 助手回复内容
            metadata: 助手消息的元数据
        """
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
        """
        获取任务状态

        Args:
            session_id: 会话 ID

        Returns:
            TaskState 或 None
        """
        task_key = self._keys.agent_task_state(session_id)
        data = await self._redis.get(task_key)
        if data is None:
            return None
        return TaskState.from_dict(json.loads(data))

    async def create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: Optional[dict[str, Any]] = None,
        missing_params: Optional[list[str]] = None,
    ) -> TaskState:
        """
        创建任务状态

        Args:
            session_id: 会话 ID
            intent: 用户意图
            collected_params: 已收集的参数
            missing_params: 缺失的参数

        Returns:
            新创建的 TaskState
        """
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

        task_key = self._keys.agent_task_state(session_id)
        await self._redis.set(
            task_key,
            json.dumps(task.to_dict()),
            ex=self._keys.TASK_STATE_TTL,
        )

        return task

    async def get_or_create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: Optional[dict[str, Any]] = None,
        missing_params: Optional[list[str]] = None,
    ) -> TaskState:
        """
        获取或创建任务状态

        Args:
            session_id: 会话 ID
            intent: 用户意图（仅用于创建）
            collected_params: 已收集的参数（仅用于创建）
            missing_params: 缺失的参数（仅用于创建）

        Returns:
            TaskState
        """
        task = await self.get_task_state(session_id)
        if task is not None:
            return task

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
        """
        更新任务状态

        Args:
            session_id: 会话 ID
            intent: 新的意图
            intent_confidence: 意图置信度
            is_confirmation: 是否是确认性回复
            collected_params: 新收集的参数（会合并）
            missing_params: 新的缺失参数列表（会替换）
            tool_results: 新的工具结果（会合并）
            status: 新的状态
            language: 语言偏好

        Returns:
            更新后的 TaskState 或 None（任务不存在）
        """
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
        """
        删除任务状态

        Args:
            session_id: 会话 ID

        Returns:
            是否成功删除
        """
        task_key = self._keys.agent_task_state(session_id)
        result = await self._redis.delete(task_key)
        return result > 0

    async def complete_task(self, session_id: str) -> bool:
        """
        完成任务（用户确认后调用）

        会删除任务状态和对话历史，为下一轮任务做准备。

        Args:
            session_id: 会话 ID

        Returns:
            是否成功
        """
        await self.delete_task_state(session_id)
        await self.clear_messages(session_id)
        return True

    async def cancel_task(self, session_id: str) -> bool:
        """
        取消任务

        会删除任务状态和对话历史。

        Args:
            session_id: 会话 ID

        Returns:
            是否成功
        """
        await self.delete_task_state(session_id)
        await self.clear_messages(session_id)
        return True

    async def get_task_context_for_prompt(self, session_id: str) -> str:
        """
        获取用于注入 Prompt 的任务上下文

        Args:
            session_id: 会话 ID

        Returns:
            格式化的上下文字符串，不存在返回空字符串
        """
        task = await self.get_task_state(session_id)
        if task is None:
            return ""
        return task.to_prompt_context()


__all__ = [
    "SessionManager",
    "SessionLockError",
    "SessionNotFoundError",
]
