"""
流式事件处理器

处理 LangGraph Agent 执行过程中的各种事件:
- on_chat_model_start: 模型开始
- on_chat_model_stream: 流式输出（文本部分给用户，JSON 部分过滤）
- on_chat_model_end: 模型结束
- on_tool_start: 工具开始（发送步骤提示）
- on_tool_end: 工具结束（保存结果到 TaskState）
- on_chain_end: 链结束

简化后：
- 策略模式只输出分析文本，JSON 卡片由 ResponseParser 处理
- 移除流式数据推送（data/insight 等），只保留 step 提示
"""

import json
from typing import Any

from loguru import logger

from app.agent_core import StreamingCallback
from app.agent_core.token_tracker import TokenTracker
from app.agents.market.filters import StreamTokenFilter
from app.db.session_store import TaskState


class EventHandler:
    """
    流式事件处理器

    职责:
    1. 过滤流式 token 输出（文本给用户，JSON 过滤）
    2. 发送工具执行步骤提示给前端
    3. 保存工具结果到 TaskState（供 CardBuilder 使用）
    4. 统计 Token 使用量
    5. 检测 return_card 调用，触发停止信号
    """

    # return_card 工具输出标记
    CARD_MARKER = "__CARD__"

    # 工具名 → 用户友好的步骤提示
    TOOL_STEP_MESSAGES: dict[str, dict[str, str]] = {
        "get_market_analysis": {
            "zh": "📊 正在获取市场分析...",
            "en": "📊 Fetching market analysis...",
        },
        "get_orderbook": {
            "zh": "📈 正在获取订单簿...",
            "en": "📈 Fetching order book...",
        },
        "get_available_symbols": {
            "zh": "🔍 正在获取可交易币对...",
            "en": "🔍 Fetching available symbols...",
        },
        "calculate_liquidation": {
            "zh": "⚠️ 正在计算爆仓价格...",
            "en": "⚠️ Calculating liquidation price...",
        },
        "suggest_tp_sl": {
            "zh": "🎯 正在计算止盈止损...",
            "en": "🎯 Calculating TP/SL...",
        },
    }

    def __init__(self):
        self._last_chain_output: Any = None
        self._card_result: dict | None = None

    def handle(
        self,
        event: dict,
        token_filter: StreamTokenFilter,
        token_tracker: TokenTracker,
        task_state: TaskState | None,
        streaming: StreamingCallback | None,
        language: str = "en",
    ) -> tuple[str | None, Any]:
        """
        处理单个事件

        Returns:
            (filtered_content, final_result)
        """
        kind = event.get("event")
        filtered_content = None
        final_result = None

        if kind == "on_chat_model_start":
            self._handle_model_start(event, token_filter, token_tracker)

        elif kind == "on_chat_model_stream":
            filtered_content = self._handle_model_stream(event, token_filter, streaming)

        elif kind == "on_chat_model_end":
            self._handle_model_end(event, token_tracker)

        elif kind == "on_tool_start":
            self._handle_tool_start(event, streaming, language)

        elif kind == "on_tool_end":
            self._handle_tool_end(event, task_state)

        elif kind == "on_chain_end":
            final_result = self._handle_chain_end(event)

        return filtered_content, final_result

    def _handle_model_start(
        self,
        event: dict,
        token_filter: StreamTokenFilter,
        token_tracker: TokenTracker,
    ) -> None:
        """处理模型开始事件"""
        model = self._extract_model(event)
        token_tracker.set_model(model)
        token_filter.reset()

    def _handle_model_stream(
        self,
        event: dict,
        token_filter: StreamTokenFilter,
        streaming: StreamingCallback | None,
    ) -> str | None:
        """处理流式输出事件"""
        chunk = event.get("data", {}).get("chunk")
        if not chunk or not hasattr(chunk, "content") or not chunk.content:
            return None

        content = chunk.content

        # 使用过滤器处理（会自动过滤 ---card--- 后的 JSON）
        should_output, filtered = token_filter.process(content)
        if should_output and filtered.strip():
            if streaming:
                streaming.token(filtered)
            return filtered

        return None

    def _handle_model_end(
        self,
        event: dict,
        token_tracker: TokenTracker,
    ) -> None:
        """处理模型结束事件 - 统计 Token"""
        output = event.get("data", {}).get("output")
        if output:
            token_tracker.extract_from_response(token_tracker._current_model, output)

    def _handle_tool_start(
        self,
        event: dict,
        streaming: StreamingCallback | None,
        language: str,
    ) -> None:
        """处理工具开始事件 - 发送步骤提示"""
        if not streaming:
            return

        tool_name = event.get("name", "unknown")
        messages = self.TOOL_STEP_MESSAGES.get(tool_name)
        if messages:
            message = messages.get(language, messages.get("en", ""))
            if message:
                streaming.step(tool_name, message)

    def _handle_tool_end(
        self,
        event: dict,
        task_state: TaskState | None,
    ) -> None:
        """处理工具结束事件 - 保存结果到 TaskState"""
        tool_name = event.get("name", "unknown")
        output = event.get("data", {}).get("output")

        if not output:
            return

        # 检测 return_card 工具的输出
        if tool_name == "return_card" and isinstance(output, str):
            if self.CARD_MARKER in output:
                # 提取卡片数据
                start = output.find(self.CARD_MARKER) + len(self.CARD_MARKER)
                end = output.find(self.CARD_MARKER, start)
                if end > start:
                    try:
                        self._card_result = json.loads(output[start:end])
                        logger.info(
                            f"[EventHandler] 检测到 return_card, scenario={self._card_result.get('scenario')}"
                        )
                    except json.JSONDecodeError:
                        pass
            return

        if not task_state:
            return

        try:
            data = json.loads(output) if isinstance(output, str) else output
        except (json.JSONDecodeError, TypeError):
            return

        if not isinstance(data, dict):
            return

        # 根据工具类型提取关键数据保存到 TaskState
        tool_result_mapping = {
            "get_market_price": [
                ("price", "market_price"),
                ("change_24h", "change_24h"),
            ],
            "get_funding_rate": [("rate", "funding_rate")],
            "calculate_liquidation": [("liquidation_price", "liquidation_price")],
            "suggest_tp_sl": [
                ("take_profit", "take_profit"),
                ("stop_loss", "stop_loss"),
            ],
        }

        mappings = tool_result_mapping.get(tool_name, [])
        for source_key, target_key in mappings:
            if source_key in data:
                task_state.tool_results[target_key] = data[source_key]

    def _handle_chain_end(self, event: dict) -> Any:
        """处理链结束事件"""
        name = event.get("name")

        # 只处理 LangGraph 的 chain_end
        if name != "LangGraph":
            return None

        output = event.get("data", {}).get("output")

        # 保存包含 messages 的输出
        if output and isinstance(output, dict) and "messages" in output:
            self._last_chain_output = output
            logger.debug(
                f"[chain_end] 保存输出, messages={len(output.get('messages', []))}"
            )

        return None

    def get_last_output(self) -> Any:
        """获取最后保存的输出"""
        return self._last_chain_output

    def get_card_result(self) -> dict | None:
        """获取 return_card 工具的卡片结果"""
        return self._card_result

    def has_card_result(self) -> bool:
        """是否已经检测到 return_card 调用"""
        return self._card_result is not None

    def reset(self) -> None:
        """重置状态"""
        self._last_chain_output = None
        self._card_result = None

    def _extract_model(self, event: dict) -> str:
        """提取模型名称"""
        serialized = event.get("data", {}).get("serialized", {})
        return (
            serialized.get("kwargs", {}).get("model")
            or serialized.get("kwargs", {}).get("model_name")
            or event.get("metadata", {}).get("ls_model_name")
            or "unknown"
        )
