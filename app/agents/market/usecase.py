"""
交易 Agent 业务编排

这是整个交易 Agent 的核心入口，所有业务流程都在这里编排。
阅读这个文件就能理解完整的业务逻辑。

业务流程：
    chat_stream() - 流式对话
        │
        ├── 1. 检查并发限制
        ├── 2. 发送"思考中"提示
        ├── 3. 启动后台 Agent 任务
        │   ├── 3.1 获取 LLM 并发锁
        │   ├── 3.2 调用 Runner.process()
        │   │   ├── 构建消息历史
        │   │   ├── 创建 Agent 实例
        │   │   ├── 流式执行 Agent
        │   │   ├── 解析响应
        │   │   └── 保存会话历史
        │   └── 3.3 发送最终结果
        ├── 4. 消费事件队列，流式输出
        └── 5. 清理资源
"""

import asyncio
from dataclasses import dataclass
from typing import Any, AsyncGenerator

from app.agent_core import FlowLogger, StreamingCallback
from app.agents.market.runner import MarketAgentRunner
from app.agents.market.stream import (
    SSEStreamHandler,
    get_llm_semaphore,
    get_sse_semaphore,
)
from app.utils.language import detect_language

__all__ = [
    "MarketUseCase",
    "SSEConcurrencyError",
]

# =============================================================================
# 配置
# =============================================================================

DEFAULT_QUEUE_TIMEOUT = 120.0  # 队列读取超时 (秒)
HEARTBEAT_INTERVAL = 15.0  # 心跳间隔 (秒) - 避免 ALB/代理超时断开连接

THINKING_MESSAGES = {
    "chat": {"en": "Thinking...", "zh": "思考中..."},
    "strategy": {
        "en": "Analyzing your trading intent...",
        "zh": "正在分析您的交易意图...",
    },
}


# =============================================================================
# 异常
# =============================================================================


class SSEConcurrencyError(Exception):
    """SSE 并发超限错误"""

    def __init__(self, message: str = "服务繁忙，请稍后重试"):
        self.message = message
        super().__init__(self.message)


# =============================================================================
# 内部处理器
# =============================================================================


@dataclass
class _AgentTask:
    """Agent 后台任务"""

    session_id: str
    user_input: str
    wallet_address: str
    model: str
    mode: str
    handler: SSEStreamHandler
    event_queue: asyncio.Queue
    event_counts: dict[str, int]
    flow: FlowLogger
    runner: MarketAgentRunner

    def _on_event(self, event: Any) -> None:
        """流式事件回调 - 将事件推送到队列"""
        if self.handler.should_skip(event.type, event.content):
            return

        event_data: dict[str, Any] = {"type": event.type, "content": event.content}
        if event.data:
            event_data["data"] = event.data

        self.event_counts[event.type] = self.event_counts.get(event.type, 0) + 1

        try:
            self.event_queue.put_nowait(event_data)
        except Exception as e:
            self.flow.error(f"事件入队失败: {type(e).__name__}: {e}")

    async def run(self) -> None:
        """执行 Agent 处理"""
        try:
            # Step 3.1: 获取 LLM 并发锁
            async with get_llm_semaphore():
                self.flow.step("获取 LLM 并发锁")

                # Step 3.2: 调用 Runner 处理
                callback = StreamingCallback(on_event=self._on_event)
                self.flow.step("调用 TradingRunner.process()")

                response = await self.runner.process(
                    session_id=self.session_id,
                    user_input=self.user_input,
                    wallet_address=self.wallet_address,
                    streaming=callback,
                    model=self.model,
                    mode=self.mode,
                )

                # Step 3.3: 发送最终结果
                self.flow.step("发送最终结果")
                result = self.handler.build_result(self.session_id, response)
                await self.event_queue.put({"type": "result", "data": result})

        except Exception as e:
            self.flow.error(f"Agent 处理错误: {e}", exc_info=True)
            await self.event_queue.put({"type": "error", "message": str(e)})
        finally:
            await self.event_queue.put(None)  # 结束信号


# =============================================================================
# 业务用例
# =============================================================================


class MarketUseCase:
    """
    市场分析 Agent 用例

    这是唯一的业务入口，所有流程都在这里编排。

    Example:
        runner = MarketAgentRunner()
        usecase = MarketUseCase(runner)
        async for event in usecase.chat_stream(session_id, "做多 BTC", ...):
            print(event)
    """

    def __init__(self, runner: MarketAgentRunner):
        self._runner = runner

    # =========================================================================
    # 核心业务：流式对话
    # =========================================================================

    async def chat_stream(
        self,
        session_id: str,
        user_input: str,
        wallet_address: str = "0x",
        model: str = "deepseek",
        mode: str = "strategy",
        queue_timeout: float = DEFAULT_QUEUE_TIMEOUT,
    ) -> AsyncGenerator[str, None]:
        """
        流式对话（主入口）

        完整流程：
        1. 检查 SSE 并发限制
        2. 发送"思考中"提示
        3. 启动后台 Agent 任务
        4. 消费事件队列，流式输出
        5. 清理资源

        Args:
            session_id: 会话 ID
            user_input: 用户输入
            wallet_address: 钱包地址
            model: 模型名称 (deepseek/claude)
            mode: 模式 (strategy/chat)
            queue_timeout: 队列超时时间

        Yields:
            SSE 格式的事件字符串

        Raises:
            SSEConcurrencyError: 并发连接数超限
        """
        flow = FlowLogger("MarketUseCase", session_id)
        flow.start("开始流式对话", model=model, mode=mode)

        # Step 1: 检查 SSE 并发限制
        semaphore = get_sse_semaphore()
        if semaphore.locked():
            flow.warning("SSE 并发超限，拒绝连接")
            raise SSEConcurrencyError()

        async with semaphore:
            # 初始化
            handler = SSEStreamHandler(mode=mode)
            event_queue: asyncio.Queue[dict[str, Any] | None] = asyncio.Queue()
            event_counts: dict[str, int] = {}

            # Step 2: 发送"思考中"提示
            text_for_lang = user_input if isinstance(user_input, str) else ""
            language = detect_language(text_for_lang)
            thinking_msg = THINKING_MESSAGES.get(mode, THINKING_MESSAGES["chat"]).get(
                language, "Thinking..."
            )
            yield (
                handler.format_event({"type": "thinking", "content": thinking_msg})
                or ""
            )

            # Step 3: 启动后台 Agent 任务
            task = _AgentTask(
                session_id=session_id,
                user_input=user_input,
                wallet_address=wallet_address,
                model=model,
                mode=mode,
                handler=handler,
                event_queue=event_queue,
                event_counts=event_counts,
                flow=flow,
                runner=self._runner,
            )
            background_task = asyncio.create_task(task.run())

            # Step 4: 消费事件队列，流式输出 (带心跳保持连接)
            try:
                last_event_time = asyncio.get_event_loop().time()

                while True:
                    try:
                        event = await asyncio.wait_for(
                            event_queue.get(), timeout=HEARTBEAT_INTERVAL
                        )
                        last_event_time = asyncio.get_event_loop().time()

                    except asyncio.TimeoutError:
                        elapsed = asyncio.get_event_loop().time() - last_event_time
                        if elapsed >= queue_timeout:
                            flow.warning(f"队列超时 ({queue_timeout}s)")
                            yield (
                                handler.format_event(
                                    {"type": "error", "message": "请求超时"}
                                )
                                or ""
                            )
                            break

                        # 发送心跳
                        yield ": heartbeat\n\n"
                        continue

                    if event is None:
                        flow.step("收到结束信号 (None)")
                        break

                    if event.get("type") == "result":
                        flow.step("收到 result 事件")
                        sse_str = handler.format_event(event)
                        if sse_str:
                            yield sse_str
                        break

                    sse_str = handler.format_event(event)
                    if sse_str:
                        yield sse_str

            except (GeneratorExit, asyncio.CancelledError) as e:
                flow.warning(f"前端断开 SSE 连接 ({type(e).__name__})")

            except Exception as e:
                flow.error(f"消费循环异常: {type(e).__name__}: {e}")

            finally:
                # Step 5: 清理资源
                task_done = background_task.done()
                flow.step(f"清理资源, background_task.done={task_done}")
                if not task_done:
                    background_task.cancel()
                    try:
                        await background_task
                    except asyncio.CancelledError:
                        flow.step("后台任务已取消")

                event_summary = ", ".join(f"{k}={v}" for k, v in event_counts.items())
                flow.end("流式对话结束", events=event_summary or "无事件")

    # =========================================================================
    # 会话管理
    # =========================================================================

    async def get_session(self, session_id: str) -> dict[str, Any] | None:
        """获取会话状态"""
        if not await self._runner.has_session(session_id):
            return None
        return {"session_id": session_id, "status": "active"}

    async def delete_session(self, session_id: str) -> bool:
        """删除会话"""
        return await self._runner.clear_session(session_id)

    async def get_history(
        self, session_id: str, limit: int | None = None
    ) -> list[dict[str, str]]:
        """获取对话历史"""
        return await self._runner.get_session_history(session_id, limit)
