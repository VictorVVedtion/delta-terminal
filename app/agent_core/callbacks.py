"""
Agent 执行回调

提供 LLM/工具调用的日志回调。
"""

import json
import time
from typing import Any
from uuid import UUID

from langchain_core.callbacks import BaseCallbackHandler
from langchain_core.outputs import LLMResult

from app.agent_core.flow_logger import FlowLogger
from app.agent_core.streaming import StreamingCallback


class AgentLoggingCallback(BaseCallbackHandler):
    """Agent 执行日志回调（只负责日志，不负责统计）"""

    def __init__(
        self,
        session_id: str,
        streaming: StreamingCallback | None = None,
        flow_logger: FlowLogger | None = None,
        mode: str = "strategy",
    ):
        self.session_id = session_id[:8]
        self.call_count = 0
        self._flow = flow_logger or FlowLogger("Agent", session_id)
        self._llm_start_time: float = 0.0
        self._current_model: str = "unknown"
        # 用 run_id 跟踪工具（支持并发）
        self._tool_names: dict[UUID, str] = {}

    def on_llm_start(
        self,
        serialized: dict[str, Any] | None,
        prompts: list[str],
        *,
        run_id: UUID,
        **kwargs: Any,
    ) -> None:
        self.call_count += 1
        self._llm_start_time = time.time()

        model = "unknown"
        if serialized:
            model = (
                serialized.get("kwargs", {}).get("model")
                or serialized.get("kwargs", {}).get("model_name")
                or "unknown"
            )

        self._current_model = model
        self._flow.llm_start(model)

    def on_llm_end(self, response: LLMResult, *, run_id: UUID, **kwargs: Any) -> None:
        duration = time.time() - self._llm_start_time if self._llm_start_time else None
        self._flow.llm_end(self._current_model, duration=duration)

    def on_tool_start(
        self,
        serialized: dict[str, Any] | None,
        input_str: str,
        *,
        run_id: UUID,
        **kwargs: Any,
    ) -> None:
        tool_name = serialized.get("name", "unknown") if serialized else "unknown"
        self._tool_names[run_id] = tool_name

        tool_args = {}
        try:
            if input_str.startswith("{"):
                tool_args = json.loads(input_str)
        except (json.JSONDecodeError, TypeError):
            pass

        self._flow.tool_start(tool_name, tool_args)

    def on_tool_end(self, output: Any, *, run_id: UUID, **kwargs: Any) -> None:
        tool_name = self._tool_names.pop(run_id, "unknown")
        self._flow.tool_end(tool_name, success=True)

    def on_tool_error(
        self, error: BaseException, *, run_id: UUID, **kwargs: Any
    ) -> None:
        tool_name = self._tool_names.pop(run_id, "unknown")
        self._flow.tool_error(tool_name, str(error))

    def on_chain_start(
        self,
        serialized: dict[str, Any] | None,
        inputs: dict[str, Any],
        *,
        run_id: UUID,
        **kwargs: Any,
    ) -> None:
        if not serialized:
            return
        name = serialized.get("name", "")
        if name and ("agent" in name.lower() or "subagent" in name.lower()):
            self._flow.phase(f"SubAgent: {name}")
            self._flow.indent()

    def on_chain_end(
        self, outputs: dict[str, Any], *, run_id: UUID, **kwargs: Any
    ) -> None:
        self._flow.dedent()
