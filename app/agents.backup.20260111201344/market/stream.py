"""
SSE 流式工具

提供 SSE 格式化和并发控制。
"""

import asyncio
import json
from dataclasses import dataclass, field
from typing import Any

# =============================================================================
# 并发控制
# =============================================================================

_SSE_SEMAPHORE: asyncio.Semaphore | None = None
_LLM_SEMAPHORE: asyncio.Semaphore | None = None

DEFAULT_SSE_CONCURRENCY = 500
DEFAULT_LLM_CONCURRENCY = 500


def get_sse_semaphore(
    max_concurrent: int = DEFAULT_SSE_CONCURRENCY,
) -> asyncio.Semaphore:
    """获取 SSE 并发信号量"""
    global _SSE_SEMAPHORE
    if _SSE_SEMAPHORE is None:
        _SSE_SEMAPHORE = asyncio.Semaphore(max_concurrent)
    return _SSE_SEMAPHORE


def get_llm_semaphore(
    max_concurrent: int = DEFAULT_LLM_CONCURRENCY,
) -> asyncio.Semaphore:
    """获取 LLM 并发信号量"""
    global _LLM_SEMAPHORE
    if _LLM_SEMAPHORE is None:
        _LLM_SEMAPHORE = asyncio.Semaphore(max_concurrent)
    return _LLM_SEMAPHORE


# =============================================================================
# SSE 格式化器
# =============================================================================


@dataclass
class SSEStreamHandler:
    """
    SSE 事件格式化器

    职责：
    - 事件格式化为 SSE 字符串
    - 事件去重（token 除外）
    - 构建最终响应
    """

    mode: str
    sent_messages: set[str] = field(default_factory=set)

    STREAM_EVENTS = ("step", "thinking", "token")

    def format_event(self, event: dict[str, Any]) -> str | None:
        """格式化事件为 SSE 字符串"""
        event_type = event.get("type", "unknown")

        if event_type in self.STREAM_EVENTS:
            return f"event: stream\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"
        elif event_type == "result":
            return f"event: result\ndata: {json.dumps(event['data'], ensure_ascii=False)}\n\n"
        elif event_type == "error":
            error_msg = event.get("message", "Unknown error")
            return f"event: error\ndata: {json.dumps({'error': error_msg})}\n\n"

        return None

    def should_skip(self, event_type: str, content: str) -> bool:
        """检查事件是否应该跳过（去重）"""
        if event_type == "token":
            return False

        dedup_key = f"{event_type}:{content}"
        if dedup_key in self.sent_messages:
            return True

        self.sent_messages.add(dedup_key)
        return False

    def build_result(self, session_id: str, response: dict[str, Any]) -> dict[str, Any]:
        """
        构建最终响应

        策略模式返回：
        - a2ui_messages: UI 卡片数据
        - require_confirmation: 是否需要确认
        - is_complete: 是否完结（用户确认后为 true）
        - final_params: 收集的最终参数
        - strategy_result: 完结时返回的策略配置（供前端调用 RPC）
        """
        result: dict[str, Any] = {
            "session_id": session_id,
            "mode": self.mode,
        }

        if self.mode == "strategy":
            is_complete = response.get("is_complete", False)
            result.update(
                {
                    "a2ui_messages": response.get("a2ui_messages", []),
                    "require_confirmation": response.get("require_confirmation", False),
                    "is_complete": is_complete,
                    "final_params": response.get("final_params"),
                }
            )

            # 任务完结时，返回策略配置
            if is_complete and response.get("strategy_result"):
                result["strategy_result"] = response["strategy_result"]

        # Token 使用统计
        if "token_usage" in response:
            result["token_usage"] = response["token_usage"]

        return result
