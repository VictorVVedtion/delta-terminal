"""
流式回调

用于实时推送分析过程到前端。

简化后只保留两种事件类型：
- step: 工具执行步骤提示（正在获取价格...）
- token: LLM 流式输出文本
"""

from dataclasses import dataclass
from typing import Any, Callable, Literal

from app.core.logging import logger

# 事件类型（简化后）
EventType = Literal["step", "token"]


@dataclass
class StreamEvent:
    """流式事件"""

    type: EventType
    content: str
    data: dict[str, Any] | None = None


class StreamingCallback:
    """
    流式回调

    用于实时推送分析过程到前端：
    - step: 工具执行步骤提示（正在获取价格...）
    - token: LLM 流式输出文本（用户可见的分析内容）

    Example:
        callback = StreamingCallback(on_event=lambda e: print(f"{e.type}: {e.content}"))
        callback.step("get_price", "正在获取 BTC 实时价格...")
        callback.token("BTC 当前价格 $95,000")
    """

    def __init__(
        self,
        on_event: Callable[[StreamEvent], None] | None = None,
    ):
        self._on_event = on_event

    def emit(self, event: StreamEvent) -> None:
        """发送事件"""
        if event.type != "token":
            logger.debug(
                f"[StreamingCallback] type={event.type}, content={event.content[:50]}"
            )
        if self._on_event:
            self._on_event(event)

    def step(self, tool: str, message: str) -> None:
        """
        发送步骤事件

        Args:
            tool: 工具名称
            message: 步骤提示消息
        """
        self.emit(StreamEvent(type="step", content=message, data={"tool": tool}))

    def token(self, content: str) -> None:
        """
        发送 token 流式事件

        Args:
            content: LLM 输出的文本内容
        """
        self.emit(StreamEvent(type="token", content=content))
