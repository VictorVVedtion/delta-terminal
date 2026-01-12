"""
TradingAgent 运行器

职责：协调各模块完成用户请求处理
- ActionHandler: 处理 A2UI action 输入
- SessionManager: 管理会话状态
- IntentSubAgent: 意图识别
- StreamingCallback: 流式事件处理

流程：
1. 接收用户输入（文本或 A2UI action）
2. 处理 action 输入（如果有）
3. 识别用户意图
4. 构建消息并执行 Agent
5. 解析响应并更新状态
6. 返回流式事件或最终结果
"""

import logging
import time
from dataclasses import dataclass, field
from typing import Any, AsyncGenerator, Dict, List, Literal, Optional, Union

from app.agent_core import (
    AgentConfig,
    StreamEvent,
    StreamEventType,
    create_token_event,
    create_end_event,
    create_error_event,
    create_card_event,
)
from app.agent_core.session.manager import SessionManager
from app.agent_core.session.state import TaskState, TaskStateStatus, Message
from app.agents.trading.agent import TradingAgent
from app.agents.trading.action_handler import ActionHandler

logger = logging.getLogger(__name__)

# =============================================================================
# 配置
# =============================================================================

MODEL_MAP: Dict[str, str] = {
    "deepseek": "deepseek/deepseek-chat-v3-0324",
    "qwen": "qwen/qwen3-max",
    "claude": "anthropic/claude-opus-4.5",
    "gemini": "google/gemini-2.0-flash",
    "grok": "x-ai/grok-3-fast",
}

AGENT_RECURSION_LIMIT = 15
DEFAULT_MAX_HISTORY = 10


# =============================================================================
# 执行上下文
# =============================================================================


@dataclass
class ExecutionContext:
    """Agent 执行上下文"""

    result: Any = None
    filtered_buffer: str = ""
    start_time: float = field(default_factory=time.time)
    language: str = "zh"
    task_state: Optional[TaskState] = None
    token_count: int = 0

    def elapsed_time(self) -> float:
        """获取已用时间（秒）"""
        return time.time() - self.start_time


# =============================================================================
# TradingAgentRunner
# =============================================================================


class TradingAgentRunner:
    """
    TradingAgent 运行器

    管理 TradingAgent 的执行生命周期，包括：
    - 会话管理
    - Action 处理
    - 消息构建
    - 流式响应

    Example:
        runner = TradingAgentRunner(session_manager)

        # 非流式处理
        response = await runner.process(
            session_id="session_123",
            user_input="帮我做多 BTC",
            wallet_address="0x123",
            model="deepseek",
            mode="strategy"
        )

        # 流式处理
        async for event in runner.stream(
            session_id="session_123",
            user_input="帮我做多 BTC",
            wallet_address="0x123"
        ):
            if event.type == StreamEventType.TOKEN:
                print(event.data, end="")
    """

    def __init__(
        self,
        session_manager: SessionManager,
        action_handler: Optional[ActionHandler] = None,
        max_history: int = DEFAULT_MAX_HISTORY,
    ) -> None:
        """
        初始化运行器

        Args:
            session_manager: 会话管理器（包含 Redis 客户端）
            action_handler: A2UI action 处理器
            max_history: 最大历史消息数
        """
        self._session = session_manager
        self._action_handler = action_handler or ActionHandler()
        self._max_history = max_history

    # =========================================================================
    # 主入口
    # =========================================================================

    async def process(
        self,
        session_id: str,
        user_input: Union[str, Dict[str, Any]],
        wallet_address: str = "",
        model: Literal["deepseek", "qwen", "claude", "gemini", "grok"] = "deepseek",
        mode: Literal["strategy", "chat"] = "strategy",
        language: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        处理用户输入（非流式）

        流程：
        1. 处理 action 输入 (如果有)
        2. 确定语言偏好
        3. 构建消息并执行 Agent
        4. 解析响应并更新状态
        5. 保存历史

        Args:
            session_id: 会话 ID
            user_input: 用户输入（文本或 A2UI action）
            wallet_address: 钱包地址
            model: LLM 模型选择
            mode: 运行模式 (strategy/chat)
            language: 语言偏好，如果为 None 则自动检测

        Returns:
            响应字典，包含 message、a2ui_messages 等
        """
        logger.info(f"[TradingRunner] 处理请求: session={session_id}, model={model}")

        # 标准化输入
        content = self._action_handler.normalize_input(user_input)

        async with self._session.session_scope(session_id, "trading", wallet_address):
            # 1. 处理 action 输入
            action_response = await self._handle_action_input(
                session_id, user_input, mode
            )
            if action_response is not None:
                return action_response

            # 2. 确定语言
            task_state = await self._session.get_task_state(session_id)
            lang = self._resolve_language(content, task_state, language)

            # 3. 执行 Agent
            ctx = await self._execute_agent(
                session_id=session_id,
                content=content,
                wallet_address=wallet_address,
                model=model,
                mode=mode,
                language=lang,
                task_state=task_state,
            )

            # 4. 解析响应
            response = self._parse_response(ctx, lang)

            # 5. 更新状态
            if mode == "strategy" and task_state:
                response = await self._update_task_state(
                    session_id, response, task_state
                )

            # 6. 保存历史
            await self._save_history(session_id, content, response)

            # 7. 添加元数据
            response["session_id"] = session_id
            response["mode"] = mode
            response["elapsed_time"] = ctx.elapsed_time()

            return response

    async def stream(
        self,
        session_id: str,
        user_input: Union[str, Dict[str, Any]],
        wallet_address: str = "",
        model: Literal["deepseek", "qwen", "claude", "gemini", "grok"] = "deepseek",
        mode: Literal["strategy", "chat"] = "strategy",
        language: Optional[str] = None,
    ) -> AsyncGenerator[StreamEvent, None]:
        """
        流式处理用户输入

        Args:
            session_id: 会话 ID
            user_input: 用户输入
            wallet_address: 钱包地址
            model: LLM 模型选择
            mode: 运行模式
            language: 语言偏好

        Yields:
            StreamEvent 流事件
        """
        logger.info(f"[TradingRunner] 流式处理: session={session_id}")

        content = self._action_handler.normalize_input(user_input)

        try:
            async with self._session.session_scope(
                session_id, "trading", wallet_address
            ):
                # 处理 action
                if self._action_handler.is_action_input(user_input):
                    action_response = await self._handle_action_input(
                        session_id, user_input, mode  # type: ignore
                    )
                    if action_response:
                        # 生成结束事件
                        yield create_end_event(
                            agent_name="trading",
                            data=action_response,
                        )
                        return

                # 获取任务状态
                task_state = await self._session.get_task_state(session_id)
                lang = self._resolve_language(content, task_state, language)

                # 构建消息
                messages = await self._build_messages(
                    session_id, content, task_state, mode
                )

                # 创建 Agent
                model_id = MODEL_MAP.get(model, MODEL_MAP["deepseek"])
                agent = TradingAgent(
                    config=AgentConfig(
                        name="trading",
                        description="交易 Agent",
                        llm_config={"model": model_id},  # type: ignore
                    )
                )
                deep_agent = agent.create(
                    wallet_address=wallet_address,
                    mode=mode,
                    language=lang,
                )

                # 流式执行
                full_response = ""
                async for event in deep_agent.stream(messages[-1]["content"]):
                    if event.type == StreamEventType.TOKEN:
                        full_response += event.data
                        yield event
                    elif event.type == StreamEventType.CARD:
                        yield event
                    elif event.type == StreamEventType.END:
                        yield event

                # 保存历史
                await self._save_history(
                    session_id,
                    content,
                    {"message": full_response},
                )

        except Exception as e:
            logger.error(f"[TradingRunner] 流式处理失败: {e}")
            yield create_error_event(
                agent_name="trading",
                error=str(e),
            )

    # =========================================================================
    # 子流程：Action 处理
    # =========================================================================

    async def _handle_action_input(
        self,
        session_id: str,
        user_input: Union[str, Dict[str, Any]],
        mode: str,
    ) -> Optional[Dict[str, Any]]:
        """
        处理 A2UI action 输入

        Args:
            session_id: 会话 ID
            user_input: 用户输入
            mode: 运行模式

        Returns:
            如果需要直接返回响应，返回响应字典；否则返回 None
        """
        if not self._action_handler.is_action_input(user_input):
            return None

        action_result = self._action_handler.process(user_input)  # type: ignore
        logger.info(f"[TradingRunner] 处理 action: {action_result.action}")

        # 取消操作
        if action_result.is_cancel:
            await self._session.cancel_task(session_id)
            return {
                "message": "已取消当前操作",
                "status": "cancelled",
                "session_id": session_id,
            }

        # 直接响应（如 confirm_config）
        if action_result.direct_response:
            if action_result.direct_response.get("is_complete"):
                await self._session.complete_task(session_id)
            return {
                **action_result.direct_response,
                "session_id": session_id,
                "mode": mode,
            }

        # 更新任务状态
        if action_result.collected_params:
            await self._session.update_task_state(
                session_id,
                collected_params=action_result.collected_params,
            )

        return None

    # =========================================================================
    # 子流程：Agent 执行
    # =========================================================================

    async def _execute_agent(
        self,
        session_id: str,
        content: str,
        wallet_address: str,
        model: str,
        mode: str,
        language: str,
        task_state: Optional[TaskState],
    ) -> ExecutionContext:
        """
        执行 Agent

        Args:
            session_id: 会话 ID
            content: 用户输入内容
            wallet_address: 钱包地址
            model: 模型选择
            mode: 运行模式
            language: 语言
            task_state: 任务状态

        Returns:
            执行上下文
        """
        ctx = ExecutionContext(language=language, task_state=task_state)

        # 构建消息
        messages = await self._build_messages(session_id, content, task_state, mode)

        # 创建 Agent
        model_id = MODEL_MAP.get(model, MODEL_MAP["deepseek"])
        agent = TradingAgent(
            config=AgentConfig(
                name="trading",
                description="交易 Agent",
            )
        )
        # 更新 LLM 配置
        agent.config.llm_config.model = model_id

        deep_agent = agent.create(
            wallet_address=wallet_address,
            mode=mode,
            language=language,
        )

        # 执行
        try:
            result = await deep_agent.run(messages[-1]["content"])
            ctx.result = result
        except Exception as e:
            logger.error(f"[TradingRunner] Agent 执行失败: {e}")
            ctx.result = f"处理请求时出错: {str(e)}"

        return ctx

    async def _build_messages(
        self,
        session_id: str,
        content: str,
        task_state: Optional[TaskState],
        mode: str,
    ) -> List[Dict[str, str]]:
        """
        构建 LLM 消息列表

        Args:
            session_id: 会话 ID
            content: 用户输入
            task_state: 任务状态
            mode: 运行模式

        Returns:
            消息列表
        """
        # 获取历史消息
        history = await self._session.get_messages_for_llm(
            session_id, limit=self._max_history
        )

        messages = list(history)

        # 在 strategy 模式下，注入任务上下文
        if mode == "strategy" and task_state and task_state.intent:
            task_context = task_state.to_prompt_context()
            enhanced_content = f"{content}\n\n{task_context}"
            messages.append({"role": "user", "content": enhanced_content})
        else:
            messages.append({"role": "user", "content": content})

        return messages

    # =========================================================================
    # 子流程：响应解析
    # =========================================================================

    def _parse_response(
        self,
        ctx: ExecutionContext,
        language: str,
    ) -> Dict[str, Any]:
        """
        解析 Agent 响应

        从 Agent 输出中提取：
        - 文本消息
        - A2UI 卡片数据（---card--- 分隔）

        Args:
            ctx: 执行上下文
            language: 语言

        Returns:
            解析后的响应字典
        """
        result = ctx.result or ""

        # 分离文本和卡片
        if "---card---" in result:
            parts = result.split("---card---", 1)
            message = parts[0].strip()
            card_json = parts[1].strip() if len(parts) > 1 else None
        else:
            message = result
            card_json = None

        response: Dict[str, Any] = {
            "message": message,
            "language": language,
        }

        # 解析卡片 JSON
        if card_json:
            try:
                import json

                card_data = json.loads(card_json)
                response["a2ui_messages"] = [card_data]
                response["card_type"] = card_data.get("type")
            except json.JSONDecodeError as e:
                logger.warning(f"[TradingRunner] 卡片 JSON 解析失败: {e}")

        return response

    # =========================================================================
    # 子流程：状态更新
    # =========================================================================

    async def _update_task_state(
        self,
        session_id: str,
        response: Dict[str, Any],
        task_state: TaskState,
    ) -> Dict[str, Any]:
        """
        根据响应更新任务状态

        Args:
            session_id: 会话 ID
            response: 响应字典
            task_state: 任务状态

        Returns:
            更新后的响应字典
        """
        # 从卡片中提取参数
        if "a2ui_messages" in response:
            for card in response["a2ui_messages"]:
                collected_params = card.get("collected_params", {})
                if collected_params:
                    await self._session.update_task_state(
                        session_id,
                        collected_params=collected_params,
                    )

        # 检查是否完成
        card_type = response.get("card_type")
        if card_type == "EXECUTION_RESULT":
            response["is_complete"] = True

        return response

    async def _save_history(
        self,
        session_id: str,
        content: str,
        response: Dict[str, Any],
    ) -> None:
        """
        保存对话历史

        Args:
            session_id: 会话 ID
            content: 用户输入
            response: 响应字典
        """
        await self._session.save_message_pair(
            session_id,
            user_content=content,
            assistant_content=response.get("message", ""),
            metadata={
                "card_type": response.get("card_type"),
                "is_complete": response.get("is_complete", False),
            },
        )

    # =========================================================================
    # 辅助方法
    # =========================================================================

    def _resolve_language(
        self,
        content: str,
        task_state: Optional[TaskState],
        explicit_language: Optional[str] = None,
    ) -> str:
        """
        确定语言偏好

        优先级：
        1. 显式指定的语言
        2. 任务状态中保存的语言
        3. 从内容中检测

        Args:
            content: 用户输入
            task_state: 任务状态
            explicit_language: 显式指定的语言

        Returns:
            语言代码 (zh/en)
        """
        if explicit_language:
            return explicit_language

        if task_state and task_state.language:
            return task_state.language

        # 简单的语言检测：检查是否包含中文字符
        if any("\u4e00" <= char <= "\u9fff" for char in content):
            return "zh"

        return "en"

    # =========================================================================
    # 公共 API
    # =========================================================================

    async def clear_session(self, session_id: str) -> bool:
        """清除会话"""
        return await self._session.delete_session(session_id)

    async def has_session(self, session_id: str) -> bool:
        """检查会话是否存在"""
        return await self._session.session_exists(session_id)

    async def get_session_history(
        self, session_id: str, limit: Optional[int] = None
    ) -> List[Dict[str, str]]:
        """获取会话历史"""
        return await self._session.get_messages_for_llm(session_id, limit)

    async def get_task_state(self, session_id: str) -> Optional[TaskState]:
        """获取任务状态"""
        return await self._session.get_task_state(session_id)

    async def cancel_task(self, session_id: str) -> bool:
        """取消任务"""
        return await self._session.cancel_task(session_id)
