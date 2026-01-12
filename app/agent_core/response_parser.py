"""
A2UI 响应解析器

从 Agent 输出中解析 A2UI JSON 响应。
支持 return_card 工具输出和 ---card--- 格式。
"""

import json
from typing import Any

from app.core.logging import logger

# A2UI 分隔符（旧格式）
CARD_SEPARATOR = "---card---"
A2UI_SEPARATOR = "---a2ui_JSON---"

# return_card 工具输出标记
CARD_MARKER = "__CARD__"

# A2UI 消息类型
A2UI_MESSAGE_TYPES = (
    "surfaceUpdate",
    "dataModelUpdate",
    "beginRendering",
    "deleteSurface",
    "scenario",
)

# 卡片类型（5种）
CARD_TYPES = (
    "STRATEGY_TYPE",
    "STRATEGY_CONFIG",
    "QUICK_TRADE",
    "EXECUTION_RESULT",
    "CLARIFICATION",
)


class ResponseParser:
    """
    Agent 响应解析器

    支持从多种格式中提取 A2UI 消息：
    - return_card 工具输出：__CARD__{...}__CARD__
    - ---card--- 格式：文本 + ---card--- + JSON
    - ---a2ui_JSON--- 格式（旧）
    """

    def __init__(
        self,
        default_message: str = "请告诉我您需要什么帮助？",
        language: str = "zh",
    ):
        self.default_message = default_message
        self.language = language
        self._card_builder = None

    @property
    def card_builder(self):
        """延迟加载 CardBuilder"""
        if self._card_builder is None:
            from app.agents.market.cards import CardBuilder

            self._card_builder = CardBuilder(self.language)
        return self._card_builder

    def set_language(self, language: str) -> None:
        """设置语言并重置 CardBuilder"""
        self.language = language
        self._card_builder = None

    def parse_with_card(
        self, result: dict[str, Any], card_data: dict[str, Any]
    ) -> dict[str, Any]:
        """
        使用已检测到的卡片数据解析响应

        当 EventHandler 已经检测到 return_card 调用时，直接使用卡片数据，
        只需要从 messages 中提取文本部分。
        """
        from langchain_core.messages import AIMessage

        messages = result.get("messages", [])
        text_parts = []

        # 只提取 AI 消息中的文本（跳过工具调用相关内容）
        for msg in messages:
            if isinstance(msg, AIMessage):
                content = msg.content if hasattr(msg, "content") else ""
                if content and isinstance(content, str):
                    # 跳过 JSON 和工具标记
                    if not content.startswith("{") and CARD_MARKER not in content:
                        text_parts.append(content)

        message = "\n\n".join(text_parts) if text_parts else ""

        logger.info(
            "[ResponseParser] 使用预检测的卡片数据",
            scenario=card_data.get("scenario"),
        )

        return {
            "message": message,
            "a2ui_messages": [card_data],
            "card_type": card_data.get("scenario", ""),
            "require_confirmation": self._has_confirm_action([card_data]),
            "is_complete": False,
            "final_params": self._extract_final_params([card_data]),
        }

    def parse(self, result: dict[str, Any]) -> dict[str, Any]:
        """解析 Agent 响应"""
        from langchain_core.messages import AIMessage, ToolMessage

        messages = result.get("messages", [])
        logger.debug(f"[ResponseParser] 收到 {len(messages)} 条消息")

        if not messages:
            return self._default_response()

        # 1. 收集所有 AI 消息内容，查找 return_card 输出
        card_data = None
        ai_contents = []

        for msg in messages:
            if isinstance(msg, ToolMessage):
                tool_content = msg.content if hasattr(msg, "content") else str(msg)
                extracted = self._try_extract_card_marker(tool_content)
                if extracted:
                    card_data = extracted
            elif isinstance(msg, AIMessage):
                content = msg.content if hasattr(msg, "content") else ""
                if content and isinstance(content, str):
                    ai_contents.append(content)

        # 2. 合并所有 AI 内容
        full_content = "".join(ai_contents)
        logger.debug(f"[ResponseParser] 合并 AI 内容长度: {len(full_content)}")

        # 如果找到 return_card 输出
        if card_data:
            logger.info(
                "[ResponseParser] 从 return_card 工具解析成功",
                scenario=card_data.get("scenario"),
            )
            # 过滤掉 JSON 和标记
            text_parts = [c for c in ai_contents if not c.startswith("{") and CARD_MARKER not in c]
            message = "".join(text_parts)
            return {
                "message": message,
                "a2ui_messages": [card_data],
                "card_type": card_data.get("scenario", ""),
                "require_confirmation": self._has_confirm_action([card_data]),
                "is_complete": False,
                "final_params": self._extract_final_params([card_data]),
            }

        # 3. 尝试从合并内容解析 ---card--- 格式
        parsed = self._try_parse_card_format(full_content)
        if parsed:
            logger.info("[ResponseParser] 解析 Card 格式成功")
            return parsed

        # 尝试 ---a2ui_JSON--- 格式
        parsed = self._try_parse_a2ui_format(full_content)
        if parsed:
            logger.info("[ResponseParser] 解析 A2UI 格式成功")
            return parsed

        # 尝试 JSON lines
        parsed = self._try_parse_json_lines(full_content)
        if parsed:
            logger.info("[ResponseParser] 解析 JSON lines 成功")
            return parsed

        # 返回纯文本响应
        logger.info("[ResponseParser] 返回纯文本响应")
        return {
            "message": full_content,
            "a2ui_messages": [],
            "require_confirmation": False,
            "is_complete": False,
            "final_params": None,
        }

    def _try_extract_card_marker(self, content: str) -> dict[str, Any] | None:
        """从 __CARD__...__CARD__ 中提取卡片数据"""
        if not isinstance(content, str) or CARD_MARKER not in content:
            return None

        # 查找 __CARD__...__CARD__ 标记
        start = content.find(CARD_MARKER)
        if start == -1:
            return None

        start += len(CARD_MARKER)
        end = content.find(CARD_MARKER, start)
        if end == -1:
            return None

        json_str = content[start:end]
        try:
            return json.loads(json_str)
        except json.JSONDecodeError:
            logger.warning("[ResponseParser] 解析 CARD_MARKER JSON 失败")
            return None

    def _try_parse_card_format(self, content: str) -> dict[str, Any] | None:
        """尝试解析 ---card--- 格式"""
        if not isinstance(content, str) or CARD_SEPARATOR not in content:
            return None

        parts = content.split(CARD_SEPARATOR, 1)
        if len(parts) != 2:
            return None

        text_part = parts[0].strip()
        json_part = parts[1].strip()

        card_data = self._parse_card_json(json_part)
        if not card_data:
            return None

        card_type = card_data.get("type", "").upper()
        if not card_type:
            card_type = card_data.get("scenario", "").upper()

        if card_type not in CARD_TYPES:
            logger.warning(f"[ResponseParser] 未知卡片类型: {card_type}")
            return None

        try:
            a2ui_card = self.card_builder.build(card_type, card_data)
            a2ui_messages = [a2ui_card]
        except Exception as e:
            logger.error(f"[ResponseParser] CardBuilder 构建失败: {e}")
            a2ui_messages = [card_data]

        return {
            "message": text_part,
            "a2ui_messages": a2ui_messages,
            "card_type": card_type,
            "require_confirmation": self._has_confirm_action(a2ui_messages),
            "is_complete": False,
            "final_params": self._extract_final_params(a2ui_messages),
        }

    def _parse_card_json(self, content: str) -> dict[str, Any] | None:
        """解析卡片 JSON"""
        content = content.strip()

        if content.startswith("```"):
            lines = content.split("\n")
            if lines[0].startswith("```"):
                lines = lines[1:]
            if lines and lines[-1].strip() == "```":
                lines = lines[:-1]
            content = "\n".join(lines)

        try:
            return json.loads(content)
        except json.JSONDecodeError:
            return self._extract_first_json_object(content)

    def _extract_first_json_object(self, content: str) -> dict[str, Any] | None:
        """从内容中提取第一个 JSON 对象"""
        depth = 0
        start = -1

        for i, char in enumerate(content):
            if char == "{":
                if depth == 0:
                    start = i
                depth += 1
            elif char == "}":
                depth -= 1
                if depth == 0 and start >= 0:
                    try:
                        return json.loads(content[start : i + 1])
                    except json.JSONDecodeError:
                        pass
                    start = -1

        return None

    def _try_parse_a2ui_format(self, content: str) -> dict[str, Any] | None:
        """尝试解析旧的 A2UI 格式"""
        if not isinstance(content, str) or A2UI_SEPARATOR not in content:
            return None

        parts = content.split(A2UI_SEPARATOR, 1)
        if len(parts) != 2:
            return None

        text_part = parts[0].strip()
        json_part = parts[1].strip()

        a2ui_messages = self._parse_json_lines(json_part)
        if not a2ui_messages:
            return None

        return {
            "message": text_part,
            "a2ui_messages": a2ui_messages,
            "require_confirmation": self._has_confirm_action(a2ui_messages),
            "is_complete": False,
            "final_params": self._extract_final_params(a2ui_messages),
        }

    def _try_parse_json_lines(self, content: str) -> dict[str, Any] | None:
        """尝试解析 JSON lines 格式"""
        if not isinstance(content, str):
            return None

        content = content.strip()
        if not any(content.startswith(f'{{"{t}') for t in A2UI_MESSAGE_TYPES):
            return None

        a2ui_messages = self._parse_json_lines(content)
        if not a2ui_messages:
            return None

        return {
            "message": "",
            "a2ui_messages": a2ui_messages,
            "require_confirmation": self._has_confirm_action(a2ui_messages),
            "is_complete": False,
            "final_params": self._extract_final_params(a2ui_messages),
        }

    def _parse_json_lines(self, content: str) -> list[dict[str, Any]]:
        """解析多行 JSON"""
        messages = []

        for line in content.split("\n"):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            try:
                obj = json.loads(line)
                if self._is_a2ui_message(obj):
                    messages.append(obj)
            except json.JSONDecodeError:
                continue

        if not messages:
            messages = self._extract_all_json_objects(content)

        return messages

    def _extract_all_json_objects(self, content: str) -> list[dict[str, Any]]:
        """从内容中提取所有 JSON 对象"""
        messages = []
        depth = 0
        start = -1

        for i, char in enumerate(content):
            if char == "{":
                if depth == 0:
                    start = i
                depth += 1
            elif char == "}":
                depth -= 1
                if depth == 0 and start >= 0:
                    try:
                        obj = json.loads(content[start : i + 1])
                        if self._is_a2ui_message(obj):
                            messages.append(obj)
                    except json.JSONDecodeError:
                        pass
                    start = -1

        return messages

    def _is_a2ui_message(self, obj: dict[str, Any]) -> bool:
        """检查是否为有效的 A2UI 消息"""
        if not isinstance(obj, dict):
            return False
        if "scenario" in obj and "data" in obj:
            return True
        if "type" in obj and obj.get("type", "").upper() in CARD_TYPES:
            return True
        return any(key in obj for key in A2UI_MESSAGE_TYPES)

    def _has_confirm_action(self, messages: list[dict[str, Any]]) -> bool:
        """检查是否包含确认按钮"""
        for msg in messages:
            if "actions" in msg:
                actions = msg.get("actions", {})
                if "confirm" in actions or "create" in actions:
                    return True
            if "surfaceUpdate" in msg:
                components = msg["surfaceUpdate"].get("components", [])
                for comp in components:
                    component_def = comp.get("component", {})
                    for _, props in component_def.items():
                        if isinstance(props, dict):
                            action = props.get("action", {})
                            if action.get("actionId") == "confirm":
                                return True
        return False

    def _extract_final_params(
        self, messages: list[dict[str, Any]]
    ) -> dict[str, Any] | None:
        """从消息中提取参数"""
        params = {}
        for msg in messages:
            if "data" in msg:
                data = msg.get("data", {})
                if "collected_params" in data:
                    params.update(data["collected_params"])
                if "params" in data and isinstance(data["params"], dict):
                    params.update(data["params"])
            if "dataModelUpdate" in msg:
                contents = msg["dataModelUpdate"].get("contents", [])
                for content in contents:
                    key = content.get("key")
                    if not key:
                        continue
                    if "valueString" in content:
                        params[key] = content["valueString"]
                    elif "valueNumber" in content:
                        params[key] = content["valueNumber"]
                    elif "valueBoolean" in content:
                        params[key] = content["valueBoolean"]

        return params if params else None

    def _default_response(self) -> dict[str, Any]:
        """默认响应"""
        return {
            "message": self.default_message,
            "a2ui_messages": [],
            "require_confirmation": False,
            "is_complete": False,
            "final_params": None,
        }
