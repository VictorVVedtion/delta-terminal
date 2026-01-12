"""
TradingAgent 运行器

职责：协调各模块完成用户请求处理
- ActionHandler: 处理 A2UI action 输入
- EventHandler: 处理流式事件
- TaskManager: 管理任务状态
"""

import time
from dataclasses import dataclass, field
from typing import Any, Literal

from langchain_community.callbacks import get_openai_callback

from app.agent_core import (
    AgentConfig,
    AgentLoggingCallback,
    FlowLogger,
    ResponseParser,
    SessionManager,
    StreamingCallback,
)
from app.agent_core.token_tracker import TokenTracker, TokenUsage
from app.agents.market.action_handler import ActionHandler
from app.agents.market.agent import MarketAgent
from app.agents.market.event_handler import EventHandler
from app.agents.market.filters import StreamTokenFilter
from app.agents.market.strategy_builder import StrategyBuilder
from app.agents.market.task_manager import TaskManager
from app.db.session_store import TaskState
from app.utils.language import detect_language

# =============================================================================
# 配置
# =============================================================================

MODEL_MAP = {
    "deepseek": "deepseek/deepseek-v3.2",
    "qwen": "qwen/qwen3-max",
    "claude": "anthropic/claude-opus-4.5",
    "gemini": "google/gemini-3-flash-preview",
    "grok": "x-ai/grok-4.1-fast",
}

AGENT_RECURSION_LIMIT = 15


# =============================================================================
# 执行上下文
# =============================================================================


@dataclass
class ExecutionContext:
    """Agent 执行上下文"""

    result: Any = None
    filtered_buffer: str = ""
    token_filter: StreamTokenFilter = field(default_factory=StreamTokenFilter)
    token_tracker: TokenTracker = field(default_factory=TokenTracker)
    start_time: float = field(default_factory=time.time)
    openai_cb: Any = None
    language: str = "en"
    task_state: TaskState | None = None

    def elapsed_time(self) -> float:
        return time.time() - self.start_time

    def get_token_usage(self) -> TokenUsage:
        return self.token_tracker.get_usage()


# =============================================================================
# MarketAgentRunner
# =============================================================================


class MarketAgentRunner:
    """
    MarketAgent 运行器

    Example:
        runner = MarketAgentRunner()
        response = await runner.process(session_id, "做多 BTC", ...)
    """

    def __init__(
        self,
        session: SessionManager | None = None,
        action_handler: ActionHandler | None = None,
        strategy_builder: StrategyBuilder | None = None,
        lock_timeout: int = 30,
        max_history: int = 10,
    ):
        # 依赖注入，便于测试
        self._session = session or SessionManager(
            agent_type="market",
            lock_timeout=lock_timeout,
            max_history=max_history,
        )
        self._parser = ResponseParser(
            default_message="请告诉我您想进行什么交易？例如：'做多 BTC 1000u 10x'"
        )
        self._action_handler = action_handler or ActionHandler()
        self._task_manager = TaskManager(self._session)
        self._strategy_builder = strategy_builder or StrategyBuilder()

    # =========================================================================
    # 主入口
    # =========================================================================

    async def process(
        self,
        session_id: str,
        user_input: str | dict[str, Any],
        wallet_address: str = "",
        streaming: StreamingCallback | None = None,
        model: Literal["deepseek", "claude"] = "deepseek",
        mode: Literal["strategy", "chat"] = "strategy",
    ) -> dict[str, Any]:
        """
        处理用户输入

        流程：
        1. 处理 action 输入 (如果有)
        2. 确定语言偏好
        3. 构建消息并执行 Agent
        4. 解析响应并更新状态
        5. 保存历史
        """
        content = self._action_handler.normalize_input(user_input)
        flow = FlowLogger("Runner", session_id)
        flow.start("处理请求", model=model, mode=mode)

        async with self._session.session_scope(session_id, wallet_address):
            # 1. 处理 action 输入
            task_state = await self._prepare_task_state(session_id, user_input, mode, flow)
            if isinstance(task_state, dict):
                # action 处理返回了直接响应
                return task_state

            # 2. 确定语言
            language = self._resolve_language(content, task_state)
            flow.step(f"语言: {language}")

            # 3. 执行 Agent
            ctx = await self._run_agent(
                session_id, content, wallet_address, streaming,
                model, mode, language, task_state, flow
            )

            # 4. 解析响应
            response = self._parse_response(ctx, language, flow)

            # 5. 更新状态
            if mode == "strategy" and task_state:
                response = await self._update_task_state(
                    session_id, user_input, task_state, response, ctx, language, flow
                )

            # 6. 保存历史
            await self._save_history(session_id, content, response)

        # 7. 添加统计信息
        self._log_metrics(flow, ctx)
        response["token_usage"] = ctx.get_token_usage().to_dict()
        if ctx.task_state:
            response["task_progress"] = ctx.task_state.get_progress()

        return response

    # =========================================================================
    # 子流程：任务状态准备
    # =========================================================================

    async def _prepare_task_state(
        self,
        session_id: str,
        user_input: str | dict[str, Any],
        mode: str,
        flow: FlowLogger,
    ) -> TaskState | dict[str, Any]:
        """
        准备任务状态

        Returns:
            TaskState: 正常流程继续
            dict: action 处理返回的直接响应，应立即返回
        """
        if mode != "strategy":
            return TaskState()

        task_state = await self._task_manager.get_or_create(session_id)
        flow.step(f"任务状态: intent={task_state.intent or 'none'}")

        # 处理 A2UI action
        if self._action_handler.is_action_input(user_input):
            result = await self._handle_action(session_id, user_input, task_state, flow)  # type: ignore
            if result is not None:
                return result
            # 重新加载状态
            task_state = await self._task_manager.get(session_id) or task_state

        return task_state

    async def _handle_action(
        self,
        session_id: str,
        user_input: dict[str, Any],
        task_state: TaskState,
        flow: FlowLogger,
    ) -> dict[str, Any] | None:
        """处理 A2UI action 输入"""
        action_result = self._action_handler.process(user_input)
        flow.step(f"处理 action: {action_result.action}")

        # 取消
        if action_result.is_cancel:
            await self._task_manager.cancel(session_id)
            return {
                "message": "已取消当前操作",
                "status": "cancelled",
                "token_usage": {"total": 0},
            }

        # 直接响应（confirm_config）
        if action_result.direct_response:
            flow.step("直接返回响应（跳过 LLM）")
            if action_result.direct_response.get("is_complete"):
                await self._task_manager.complete(session_id)
            return {
                **action_result.direct_response,
                "session_id": session_id,
                "mode": "strategy",
                "token_usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            }

        # 更新参数
        if action_result.collected_params:
            await self._task_manager.update_from_action(
                session_id, task_state,
                action_result.collected_params, action_result.is_confirmation
            )
            flow.step(f"更新参数: {list(action_result.collected_params.keys())}")

        return None

    # =========================================================================
    # 子流程：Agent 执行
    # =========================================================================

    async def _run_agent(
        self,
        session_id: str,
        content: str,
        wallet_address: str,
        streaming: StreamingCallback | None,
        model: str,
        mode: str,
        language: str,
        task_state: TaskState | None,
        flow: FlowLogger,
    ) -> ExecutionContext:
        """构建消息并执行 Agent"""
        # 构建消息
        history = await self._session.get_history(session_id)
        messages = self._build_messages(history, content, task_state, mode)
        flow.step(f"消息历史: {len(history)} 条")

        # 执行
        return await self._execute_agent(
            session_id, messages, wallet_address, streaming,
            model, mode, language, flow, task_state
        )

    async def _execute_agent(
        self,
        session_id: str,
        messages: list[dict],
        wallet_address: str,
        streaming: StreamingCallback | None,
        model: str,
        mode: str,
        language: str,
        flow: FlowLogger,
        task_state: TaskState | None = None,
    ) -> ExecutionContext:
        """创建并执行 Agent"""
        # 创建 Agent
        model_id = MODEL_MAP.get(model, MODEL_MAP["deepseek"])
        agent = MarketAgent(
            config=AgentConfig(name="market", description="市场分析 Agent", model=model_id)
        )
        deep_agent = agent.create(wallet_address=wallet_address, mode=mode, language=language)

        # 配置
        callback = AgentLoggingCallback(session_id, streaming, flow, mode)
        config = {
            "configurable": {"thread_id": session_id},
            "callbacks": [callback],
            "recursion_limit": AGENT_RECURSION_LIMIT,
        }

        # 执行
        ctx = ExecutionContext(language=language, task_state=task_state)
        event_handler = EventHandler()
        flow.step("执行 Agent")

        event_count = 0
        try:
            with get_openai_callback() as cb:
                async for event in deep_agent.astream_events(
                    {"messages": messages}, config=config, version="v2"
                ):
                    event_count += 1
                    filtered, _ = event_handler.handle(
                        event, ctx.token_filter, ctx.token_tracker,
                        ctx.task_state, streaming, ctx.language
                    )
                    if filtered:
                        ctx.filtered_buffer += filtered
                ctx.openai_cb = cb

            flow.step(f"astream_events 完成, 共 {event_count} 个事件")

        except Exception as e:
            flow.error(f"astream_events 异常: {type(e).__name__}: {e}")
            raise

        ctx.result = event_handler.get_last_output()
        flow.step(f"Agent 执行完成, has_result={ctx.result is not None}")

        return ctx

    # =========================================================================
    # 子流程：响应解析
    # =========================================================================

    def _parse_response(
        self,
        ctx: ExecutionContext,
        language: str,
        flow: FlowLogger,
    ) -> dict[str, Any]:
        """解析 Agent 响应"""
        self._parser.set_language(language)

        # DEBUG 日志
        if ctx.result and "messages" in ctx.result:
            from langchain_core.messages import AIMessage
            for i, msg in enumerate(ctx.result["messages"]):
                if isinstance(msg, AIMessage):
                    content = msg.content if hasattr(msg, "content") else str(msg)
                    flow.step(f"[DEBUG] AIMessage[{i}] 内容长度={len(content)}, 开头={content[:100] if content else 'empty'}...")

        return self._parser.parse(ctx.result or {"messages": []})

    # =========================================================================
    # 子流程：状态更新
    # =========================================================================

    async def _update_task_state(
        self,
        session_id: str,
        user_input: str | dict[str, Any],
        task_state: TaskState,
        response: dict[str, Any],
        ctx: ExecutionContext,
        language: str,
        flow: FlowLogger,
    ) -> dict[str, Any]:
        """更新任务状态并处理完成"""
        # 更新状态
        tool_results = ctx.task_state.tool_results if ctx.task_state else None
        lang_to_save = language if not task_state.language else None
        await self._task_manager.update_from_response(
            session_id, response, tool_results, lang_to_save
        )

        # 处理完成
        action = user_input.get("action") if isinstance(user_input, dict) else None
        await self._task_manager.handle_completion(session_id, response, action)

        # 构建完成响应
        if response.get("is_complete") or action == "confirm":
            response = self._build_completion_response(response, task_state, action)
            flow.step("任务完结，构建策略配置")

        return response

    def _build_completion_response(
        self,
        response: dict[str, Any],
        task_state: TaskState,
        action: str | None,
    ) -> dict[str, Any]:
        """构建任务完结响应"""
        # 合并参数
        final_params = {
            **task_state.collected_params,
            **(response.get("final_params") or {}),
        }

        # 市场数据
        market_data = None
        if task_state.tool_results:
            market_data = {
                "price": task_state.tool_results.get("market_price"),
                "liquidation_price": task_state.tool_results.get("liquidation_price"),
            }

        # 构建策略结果
        strategy_result = self._strategy_builder.build(
            intent=task_state.intent or "paper_trading",
            collected_params=final_params,
            market_data=market_data,
        )

        response["is_complete"] = True
        response["final_params"] = final_params
        response["strategy_result"] = strategy_result.to_dict()

        return response

    async def _save_history(
        self,
        session_id: str,
        content: str,
        response: dict[str, Any],
    ) -> None:
        """保存历史并更新状态"""
        await self._session.save_messages(
            session_id,
            user_content=content,
            assistant_content=response.get("message", ""),
        )

        if response.get("final_params"):
            await self._session.update_state(
                session_id,
                context={"final_params": response["final_params"]},
                status="completed" if response.get("is_complete") else None,
            )

    # =========================================================================
    # 辅助方法
    # =========================================================================

    def _resolve_language(self, content: str, task_state: TaskState | None) -> str:
        """确定语言偏好"""
        if task_state and task_state.language:
            return task_state.language
        return detect_language(content)

    def _build_messages(
        self,
        history: list[dict[str, str]],
        content: str,
        task_state: TaskState | None,
        mode: str,
    ) -> list[dict[str, str]]:
        """构建消息列表"""
        messages = list(history)

        if mode == "strategy" and task_state and task_state.intent:
            task_context = task_state.to_prompt_context()
            enhanced_content = f"{content}\n\n{task_context}"
            messages.append({"role": "user", "content": enhanced_content})
        else:
            messages.append({"role": "user", "content": content})

        return messages

    def _log_metrics(self, flow: FlowLogger, ctx: ExecutionContext) -> None:
        """记录指标"""
        usage = ctx.get_token_usage()
        model_stats = (
            {model: (stats["prompt"], stats["completion"]) for model, stats in usage.by_model.items()}
            if usage.by_model else None
        )
        flow.log_metrics(
            total_time=ctx.elapsed_time(),
            llm_time=ctx.elapsed_time(),
            prompt_tokens=usage.prompt,
            completion_tokens=usage.completion,
            total_tokens=usage.total,
            model_stats=model_stats,
        )

    # =========================================================================
    # 公共 API
    # =========================================================================

    async def clear_session(self, session_id: str) -> bool:
        return await self._session.delete(session_id)

    async def has_session(self, session_id: str) -> bool:
        return await self._session.exists(session_id)

    async def get_session_history(self, session_id: str, limit: int | None = None) -> list[dict[str, str]]:
        return await self._session.get_history(session_id, limit)

    async def get_task_state(self, session_id: str) -> TaskState | None:
        return await self._task_manager.get(session_id)

    async def cancel_task(self, session_id: str) -> bool:
        return await self._task_manager.cancel(session_id)
