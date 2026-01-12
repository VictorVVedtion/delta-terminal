"""
Card Skill - 返回 A2UI 卡片的工具

LLM 通过调用此工具来返回卡片，实现：
1. 文本全部流式输出，无需过滤
2. 卡片由代码生成，100% 稳定
3. LLM 只需选择卡片类型和传参数
4. 调用后抛出 CardReturnException 强制停止 Agent 循环
"""

import json
from typing import Any, Callable

from langchain_core.tools import tool

from app.agents.market.cards import CardBuilder
from app.core.exceptions import CardReturnException
from app.core.logging import logger
from app.skills.base import BaseSkill


def _parse_json_arg(value: Any) -> Any:
    """解析可能是 JSON 字符串的参数"""
    if value is None:
        return None
    if isinstance(value, (dict, list)):
        return value
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return value
    return value


class CardSkill(BaseSkill):
    """
    Card Skill - 提供返回卡片的工具

    LLM 调用 return_card 工具来返回卡片，而不是在文本中输出 JSON。
    """

    name = "card"
    description = "返回 A2UI 卡片的工具"

    def __init__(self, language: str = "zh"):
        self._language = language
        self._builder = CardBuilder(language)

    def get_tools(self) -> list[Callable]:
        """返回卡片工具"""
        return [self._create_return_card_tool()]

    def _create_return_card_tool(self) -> Callable:
        """创建 return_card 工具"""
        builder = self._builder

        @tool
        def return_card(
            card_type: str,
            question: str = "",
            category: str = "",
            options: str = "",
            allow_custom_input: bool = False,
            collected_params: str = "",
            market: str = "",
            params: str = "",
            risk: str = "",
            symbol: str = "",
            strategy_type: str = "",
        ) -> str:
            """
            返回 A2UI 卡片给用户。完成分析后必须调用此工具返回卡片。

            卡片类型及用途：
            - CLARIFICATION: 追问缺失参数（如杠杆、仓位大小、交易方向）
            - STRATEGY_TYPE: 让用户选择策略类型（网格/趋势/定投）
            - QUICK_TRADE: 交易确认面板（所有交易参数已收集完成）
            - STRATEGY_CREATE: 策略创建确认面板（策略类型已选择）

            Args:
                card_type: 卡片类型 (CLARIFICATION/STRATEGY_TYPE/QUICK_TRADE/STRATEGY_CREATE)
                question: 追问问题（CLARIFICATION/STRATEGY_TYPE 使用）
                category: 追问类别，如 "leverage"/"side"/"size"（CLARIFICATION 使用）
                options: 选项列表，格式 [{"id": "5", "label": "5x", "recommended": true}]
                allow_custom_input: 是否允许自定义输入（CLARIFICATION 使用）
                collected_params: 已收集的参数，如 {"symbol": "BTC-PERP", "side": "long"}
                market: 市场信息（QUICK_TRADE 使用），格式 {"symbol": "BTC-PERP", "price": 95000, "change_24h": 2.5}
                params: 交易参数（QUICK_TRADE 使用）或策略参数列表（STRATEGY_CREATE 使用）
                risk: 风险信息（QUICK_TRADE 使用），格式 {"liquidation_price": 76000, "risk_level": "low"}
                symbol: 交易对（STRATEGY_CREATE 使用）
                strategy_type: 策略类型（STRATEGY_CREATE 使用）

            Returns:
                JSON 格式的卡片数据

            Examples:
                # 追问杠杆
                return_card(
                    card_type="CLARIFICATION",
                    question="您希望使用多少倍杠杆？",
                    category="leverage",
                    options=[{"id": "5", "label": "5x (保守)", "recommended": True}, {"id": "10", "label": "10x"}],
                    collected_params={"symbol": "BTC-PERP", "side": "long", "size": 2000}
                )

                # 策略类型选择
                return_card(
                    card_type="STRATEGY_TYPE",
                    question="请选择策略类型",
                    collected_params={"symbol": "BTC-PERP"}
                )

                # 交易确认
                return_card(
                    card_type="QUICK_TRADE",
                    market={"symbol": "BTC-PERP", "price": 95000, "change_24h": 2.5},
                    params={"side": "long", "size": 2000, "leverage": 5},
                    risk={"liquidation_price": 76000, "risk_level": "low"}
                )

                # 策略创建确认
                return_card(
                    card_type="STRATEGY_CREATE",
                    symbol="BTC-PERP",
                    strategy_type="trend",
                    params=[
                        {"key": "direction", "label": "方向", "value": "long", "display": "做多"},
                        {"key": "leverage", "label": "杠杆", "value": 5, "display": "5x"}
                    ],
                    collected_params={"symbol": "BTC-PERP", "strategy_type": "trend"}
                )
            """
            card_type_upper = card_type.upper()
            logger.info(f"[CardSkill] return_card: type={card_type_upper}")

            # 解析 JSON 字符串参数
            parsed_options = _parse_json_arg(options) if options else []
            parsed_collected = _parse_json_arg(collected_params) if collected_params else {}
            parsed_market = _parse_json_arg(market) if market else {}
            parsed_params = _parse_json_arg(params) if params else {}
            parsed_risk = _parse_json_arg(risk) if risk else {}

            # 构建卡片数据
            data: dict[str, Any] = {}

            if card_type_upper in ["CLARIFICATION", "RISK_PREFERENCE"]:
                data = {
                    "question": question,
                    "category": category,
                    "options": parsed_options or [],
                    "allow_custom_input": allow_custom_input,
                    "collected_params": parsed_collected or {},
                }
            elif card_type_upper == "STRATEGY_TYPE":
                data = {
                    "question": question or "请选择策略类型",
                    "options": parsed_options or None,  # None 时使用默认选项
                    "collected_params": parsed_collected or {},
                }
            elif card_type_upper == "QUICK_TRADE":
                data = {
                    "market": parsed_market or {},
                    "params": parsed_params or {},
                    "risk": parsed_risk or {},
                }
            elif card_type_upper == "STRATEGY_CREATE":
                data = {
                    "symbol": symbol,
                    "strategy_type": strategy_type,
                    "params": parsed_params or [],
                    "collected_params": parsed_collected or {},
                }

            try:
                card = builder.build(card_type_upper, data)
                logger.info("[CardSkill] 构建卡片成功, 抛出 CardReturnException 停止循环")
                # 抛出异常强制停止 Agent 循环
                raise CardReturnException(card)
            except CardReturnException:
                # 重新抛出 CardReturnException
                raise
            except Exception as e:
                logger.error(f"[CardSkill] build card failed: {e}")
                return f"Error: {e}"

        return return_card
