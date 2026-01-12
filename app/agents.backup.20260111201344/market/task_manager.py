"""
任务状态管理器

管理策略模式下的 TaskState 生命周期:
- 创建/加载任务状态
- 更新参数和状态
- 处理任务完成/取消
"""

from typing import Any

from app.agent_core import SessionManager
from app.db.session_store import TaskState


class TaskManager:
    """
    任务状态管理器

    封装 TaskState 的 CRUD 操作，提供更高层的业务逻辑
    """

    def __init__(self, session: SessionManager):
        self._session = session

    async def get_or_create(self, session_id: str) -> TaskState:
        """获取或创建任务状态"""
        return await self._session.get_or_create_task_state(session_id)

    async def get(self, session_id: str) -> TaskState | None:
        """获取任务状态"""
        return await self._session.get_task_state(session_id)

    async def update_from_action(
        self,
        session_id: str,
        task_state: TaskState,
        collected_params: dict[str, Any],
        is_confirmation: bool = False,
    ) -> TaskState | None:
        """
        从 action 更新任务状态

        Args:
            session_id: 会话 ID
            task_state: 当前任务状态
            collected_params: 新收集的参数
            is_confirmation: 是否确认操作

        Returns:
            更新后的任务状态
        """
        if not collected_params:
            return task_state

        # 合并参数
        merged_params = {**task_state.collected_params, **collected_params}

        await self._session.update_task_state(
            session_id,
            collected_params=merged_params,
            is_confirmation=is_confirmation,
        )

        return await self._session.get_task_state(session_id)

    async def update_from_response(
        self,
        session_id: str,
        response: dict[str, Any],
        tool_results: dict[str, Any] | None = None,
        language: str | None = None,
    ) -> None:
        """
        从 LLM 响应更新任务状态

        Args:
            session_id: 会话 ID
            response: LLM 响应
            tool_results: 工具调用结果
            language: 语言偏好 (首次设置后保持)
        """
        update_kwargs: dict[str, Any] = {}

        # 从响应中提取意图
        if "intent" in response:
            update_kwargs["intent"] = response["intent"]
        if "intent_confidence" in response:
            update_kwargs["intent_confidence"] = response["intent_confidence"]
        if "is_confirmation" in response:
            update_kwargs["is_confirmation"] = response["is_confirmation"]

        # 从响应中提取已收集的参数
        if "collected_params" in response:
            update_kwargs["collected_params"] = response["collected_params"]
        elif "final_params" in response:
            update_kwargs["collected_params"] = response["final_params"]

        # 从响应中提取缺失参数
        if "missing_params" in response:
            update_kwargs["missing_params"] = response["missing_params"]

        # 工具结果
        if tool_results:
            update_kwargs["tool_results"] = tool_results

        # 语言偏好 (仅首次设置)
        if language:
            update_kwargs["language"] = language

        # 更新状态
        if response.get("is_complete"):
            update_kwargs["status"] = "ready"

        if update_kwargs:
            await self._session.update_task_state(session_id, **update_kwargs)

    async def handle_completion(
        self,
        session_id: str,
        response: dict[str, Any],
        action: str | None = None,
    ) -> None:
        """
        处理任务完成或取消

        Args:
            session_id: 会话 ID
            response: LLM 响应
            action: 用户 action (如果有)
        """
        # 取消操作
        if action == "cancel":
            await self._session.cancel_task(session_id)
            return

        # 确认类操作（任务完成）
        completion_actions = ("confirm", "create", "execute_action")
        if action in completion_actions or response.get("is_complete"):
            await self._session.complete_task(session_id)

    async def cancel(self, session_id: str) -> bool:
        """取消任务"""
        return await self._session.cancel_task(session_id)

    async def complete(self, session_id: str) -> bool:
        """完成任务"""
        return await self._session.complete_task(session_id)
