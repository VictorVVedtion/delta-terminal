"""
A2UI 卡片技能类

CardSkill 提供 A2UI 模式下的交互式卡片生成功能。
支持策略选择、配置、快速交易、执行结果和追问澄清等场景。
"""

from typing import Any, Callable

from app.skills.base import BaseSkill, register_skill, skill

from app.skills.card.insight import (
    create_strategy_type_card,
    create_strategy_config_card,
    create_quick_trade_card,
    create_execution_result_card,
    create_clarification_card,
    create_risk_slider_param,
)


@register_skill
class CardSkill(BaseSkill):
    """
    A2UI 卡片生成技能

    提供 Agent-to-UI 模式下的交互式卡片生成功能。
    AI 返回结构化的 InsightData，前端渲染为可交互的 UI 控件。

    核心理念：
    - AI Proposer, Human Approver
    - AI 提出建议，用户调整并确认

    支持的卡片类型：
    - STRATEGY_TYPE: 策略类型选择
    - STRATEGY_CONFIG: 策略配置（仓位、杠杆、K线等）
    - QUICK_TRADE: 快速交易确认
    - EXECUTION_RESULT: 执行结果展示
    - CLARIFICATION: 追问澄清

    使用示例：

        from app.skills.card import CardSkill

        skill = CardSkill()
        tools = skill.get_tools()

        # 创建策略类型选择卡片
        card = create_strategy_type_card(
            options=[
                {"value": "grid", "label": "网格策略"},
                {"value": "rsi", "label": "RSI反转"},
            ],
            recommended="grid"
        )

        # 创建快速交易卡片
        trade_card = create_quick_trade_card(
            symbol="BTC-PERP",
            side="long",
            margin=1000,
            leverage=10,
            current_price=100000.0
        )
    """

    name = "card"
    description = "A2UI 卡片生成技能，用于创建交互式 InsightData 卡片"
    version = "1.0.0"

    def get_tools(self) -> list[Callable]:
        """
        返回该技能提供的工具函数列表

        Returns:
            List[Callable]: 卡片生成工具函数列表
        """
        return [
            create_strategy_type_card,
            create_strategy_config_card,
            create_quick_trade_card,
            create_execution_result_card,
            create_clarification_card,
            create_risk_slider_param,
        ]

    # =========================================================================
    # 便捷方法（可直接调用）
    # =========================================================================

    @skill(
        name="create_strategy_type_card",
        description="创建策略类型选择卡片",
        parameters={
            "options": {
                "type": "array",
                "description": "策略选项列表",
            },
            "recommended": {
                "type": "string",
                "description": "推荐的策略ID",
            },
        },
    )
    def strategy_type_card(
        self,
        options: list[dict] | None = None,
        recommended: str | None = None,
        collected_params: dict | None = None,
        question: str = "请选择策略类型",
    ) -> dict[str, Any]:
        """创建策略类型选择卡片"""
        return create_strategy_type_card.invoke({
            "options": options,
            "recommended": recommended,
            "collected_params": collected_params,
            "question": question,
        })

    @skill(
        name="create_strategy_config_card",
        description="创建策略配置卡片",
        parameters={
            "strategy_type": {
                "type": "string",
                "description": "策略类型",
            },
            "symbol": {
                "type": "string",
                "description": "交易对",
            },
        },
    )
    def strategy_config_card(
        self,
        strategy_type: str,
        symbol: str,
        params: list[dict] | None = None,
        defaults: dict | None = None,
        collected_params: dict | None = None,
        current_price: float | None = None,
        risk_preview: dict | None = None,
    ) -> dict[str, Any]:
        """创建策略配置卡片"""
        return create_strategy_config_card.invoke({
            "strategy_type": strategy_type,
            "symbol": symbol,
            "params": params,
            "defaults": defaults,
            "collected_params": collected_params,
            "current_price": current_price,
            "risk_preview": risk_preview,
        })

    @skill(
        name="create_quick_trade_card",
        description="创建快速交易确认卡片",
        parameters={
            "symbol": {"type": "string", "description": "交易对"},
            "side": {"type": "string", "description": "方向 (long/short)"},
            "margin": {"type": "number", "description": "保证金"},
            "leverage": {"type": "integer", "description": "杠杆倍数"},
            "current_price": {"type": "number", "description": "当前价格"},
        },
    )
    def quick_trade_card(
        self,
        symbol: str,
        side: str,
        margin: float,
        leverage: int,
        current_price: float,
        stop_loss: float | None = None,
        take_profit: float | None = None,
        liquidation_price: float | None = None,
        risk_level: str = "medium",
    ) -> dict[str, Any]:
        """创建快速交易确认卡片"""
        return create_quick_trade_card.invoke({
            "symbol": symbol,
            "side": side,
            "margin": margin,
            "leverage": leverage,
            "current_price": current_price,
            "stop_loss": stop_loss,
            "take_profit": take_profit,
            "liquidation_price": liquidation_price,
            "risk_level": risk_level,
        })

    @skill(
        name="create_execution_result_card",
        description="创建执行结果卡片",
        parameters={
            "success": {"type": "boolean", "description": "是否成功"},
            "result_type": {"type": "string", "description": "结果类型"},
            "message": {"type": "string", "description": "结果消息"},
        },
    )
    def execution_result_card(
        self,
        success: bool,
        result_type: str = "trade",
        order_id: str | None = None,
        executed_price: float | None = None,
        message: str = "",
        details: dict | None = None,
        strategy_prompt: str | None = None,
    ) -> dict[str, Any]:
        """创建执行结果卡片"""
        return create_execution_result_card.invoke({
            "success": success,
            "result_type": result_type,
            "order_id": order_id,
            "executed_price": executed_price,
            "message": message,
            "details": details,
            "strategy_prompt": strategy_prompt,
        })

    @skill(
        name="create_clarification_card",
        description="创建追问澄清卡片",
        parameters={
            "question": {"type": "string", "description": "追问问题"},
            "category": {"type": "string", "description": "问题类别"},
            "options": {"type": "array", "description": "选项列表"},
        },
    )
    def clarification_card(
        self,
        question: str,
        category: str = "general",
        options: list[dict] | None = None,
        allow_custom: bool = True,
        custom_placeholder: str | None = None,
        collected_params: dict | None = None,
        remaining_questions: int = 0,
        context_hint: str | None = None,
    ) -> dict[str, Any]:
        """创建追问澄清卡片"""
        return create_clarification_card.invoke({
            "question": question,
            "category": category,
            "options": options,
            "allow_custom": allow_custom,
            "custom_placeholder": custom_placeholder,
            "collected_params": collected_params,
            "remaining_questions": remaining_questions,
            "context_hint": context_hint,
        })


# =============================================================================
# 便捷工厂函数
# =============================================================================


def get_card_skill() -> CardSkill:
    """
    获取 CardSkill 实例

    Returns:
        CardSkill: 卡片技能实例
    """
    return CardSkill()


def get_card_tools() -> list[Callable]:
    """
    获取所有卡片生成工具

    Returns:
        List[Callable]: 工具函数列表
    """
    return CardSkill().get_tools()
