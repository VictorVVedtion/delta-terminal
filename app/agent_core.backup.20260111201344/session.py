"""
会话管理

封装 Redis 会话存储的操作，提供统一的会话生命周期管理。
"""

from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from app.core.logging import logger
from app.db.session_store import Message, SessionStore, TaskState, get_session_store


class SessionLockError(Exception):
    """会话正在被其他请求处理"""


class SessionNotFoundError(Exception):
    """会话不存在"""


class SessionManager:
    """
    会话管理器

    提供：
    - 分布式锁管理
    - 会话生命周期
    - 历史消息管理

    Example:
        manager = SessionManager()
        async with manager.session_scope(session_id, wallet_address):
            messages = await manager.get_history(session_id)
            # ... 处理逻辑
            await manager.save_message(session_id, user_msg, assistant_msg)
    """

    def __init__(
        self,
        agent_type: str,
        store: SessionStore | None = None,
        lock_timeout: int = 30,
        max_history: int = 10,
    ):
        self.agent_type = agent_type
        self._store = store
        self._lock_timeout = lock_timeout
        self._max_history = max_history

    @property
    def store(self) -> SessionStore:
        """延迟获取会话存储"""
        if self._store is None:
            self._store = get_session_store()
        return self._store

    @asynccontextmanager
    async def session_scope(
        self,
        session_id: str,
        wallet_address: str = "",
        **context: Any,
    ) -> AsyncIterator[None]:
        """
        会话作用域

        获取锁 -> 确保存在 -> 执行 -> 刷新 TTL -> 释放锁
        """
        if not await self.store.acquire_lock(session_id, self._lock_timeout):
            logger.warning(f"[SessionManager] 会话被锁定: {session_id[:8]}")
            raise SessionLockError(f"Session {session_id} is being processed")

        try:
            await self._ensure_session(session_id, wallet_address, **context)
            yield
            await self.store.refresh_session_ttl(session_id)
        finally:
            await self.store.release_lock(session_id)

    async def _ensure_session(
        self,
        session_id: str,
        wallet_address: str,
        **context: Any,
    ) -> None:
        """确保会话存在"""
        if not await self.store.session_exists(session_id):
            await self.store.create_session(
                session_id=session_id,
                agent_type=self.agent_type,
                wallet_address=wallet_address,
                initial_context=context,
            )
            logger.info(f"[SessionManager] 新建会话: {session_id[:8]}")

    async def get_history(
        self,
        session_id: str,
        limit: int | None = None,
    ) -> list[dict[str, str]]:
        """获取历史消息（LLM 格式）"""
        messages = await self.store.get_history(
            session_id,
            limit=limit or self._max_history,
        )
        return [{"role": m.role, "content": m.content} for m in messages]

    async def save_messages(
        self,
        session_id: str,
        user_content: str,
        assistant_content: str,
        metadata: dict[str, Any] | None = None,
    ) -> None:
        """保存对话消息对"""
        # 保存用户消息
        await self.store.add_message(
            session_id,
            Message(role="user", content=user_content),
        )
        # 保存助手消息
        await self.store.add_message(
            session_id,
            Message(
                role="assistant",
                content=assistant_content,
                metadata=metadata or {},
            ),
        )

    async def update_state(
        self,
        session_id: str,
        context: dict[str, Any] | None = None,
        status: str | None = None,
    ) -> None:
        """更新会话状态"""
        await self.store.update_session(session_id, context=context, status=status)

    async def exists(self, session_id: str) -> bool:
        """检查会话是否存在"""
        return await self.store.session_exists(session_id)

    async def delete(self, session_id: str) -> bool:
        """删除会话"""
        result = await self.store.delete_session(session_id)
        if result:
            logger.info(f"[SessionManager] 会话已删除: {session_id[:8]}")
        return result

    # =========================================================================
    # 任务状态管理
    # =========================================================================

    async def get_task_state(self, session_id: str) -> TaskState | None:
        """
        获取任务状态

        Args:
            session_id: 会话 ID

        Returns:
            任务状态，不存在返回 None
        """
        return await self.store.get_task_state(session_id)

    async def get_or_create_task_state(
        self,
        session_id: str,
        intent: str = "",
        collected_params: dict[str, Any] | None = None,
        missing_params: list[str] | None = None,
    ) -> TaskState:
        """
        获取或创建任务状态

        Args:
            session_id: 会话 ID
            intent: 初始意图
            collected_params: 初始已收集参数
            missing_params: 初始缺失参数

        Returns:
            任务状态
        """
        return await self.store.get_or_create_task_state(
            session_id,
            intent=intent,
            collected_params=collected_params,
            missing_params=missing_params,
        )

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
            更新后的任务状态
        """
        return await self.store.update_task_state(
            session_id,
            intent=intent,
            intent_confidence=intent_confidence,
            is_confirmation=is_confirmation,
            collected_params=collected_params,
            missing_params=missing_params,
            tool_results=tool_results,
            status=status,
            language=language,
        )

    async def complete_task(self, session_id: str) -> bool:
        """
        完成任务（用户确认下单后调用）

        会删除任务状态和对话历史，为下一轮任务做准备。

        Args:
            session_id: 会话 ID

        Returns:
            是否成功
        """
        # 删除任务状态
        await self.store.delete_task_state(session_id)
        # 清空对话历史
        await self.store.clear_history(session_id)
        logger.info(f"[SessionManager] 任务完成，已清理: {session_id[:8]}")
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
        await self.store.delete_task_state(session_id)
        await self.store.clear_history(session_id)
        logger.info(f"[SessionManager] 任务取消，已清理: {session_id[:8]}")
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
