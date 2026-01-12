"""
A2UI 卡片技能包

提供 Agent-to-UI (A2UI) 模式下的交互式卡片生成功能。

A2UI 核心理念：
- AI Proposer, Human Approver
- AI 返回结构化的 InsightData
- 前端渲染为可交互的 UI 控件
- 用户调整参数后批准或拒绝

核心卡片类型：
- STRATEGY_TYPE: 策略类型选择
- STRATEGY_CONFIG: 策略配置（仓位、杠杆、K线级别等）
- QUICK_TRADE: 快速交易确认
- EXECUTION_RESULT: 执行结果展示
- CLARIFICATION: 追问澄清

使用示例：

    # 方式一：使用技能类
    from app.skills.card import CardSkill

    skill = CardSkill()
    tools = skill.get_tools()

    # 方式二：直接使用工具函数
    from app.skills.card import (
        create_strategy_type_card,
        create_strategy_config_card,
        create_quick_trade_card,
        create_execution_result_card,
        create_clarification_card,
    )

    # 创建策略类型选择卡片
    card = create_strategy_type_card(
        options=[
            {"value": "grid", "label": "网格策略", "description": "价格区间内高抛低吸"},
            {"value": "rsi", "label": "RSI反转", "description": "超买超卖信号交易"},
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

    # 方式三：使用构建器
    from app.skills.card import build_param, build_action, build_insight

    param = build_param(
        id="leverage",
        label="杠杆倍数",
        param_type="slider",
        value=10,
        min=1,
        max=50,
        step=1,
        unit="x"
    )

参数控件类型：
- slider: 数值范围滑块
- heatmap_slider: 热力图滑块（风险等级）
- number: 数字输入框
- toggle: 开关切换
- button_group: 按钮组单选
- select: 下拉选择
- input: 文本输入
- logic_builder: 条件逻辑构建器
"""

from typing import List

# 技能类
from app.skills.card.skill import (
    CardSkill,
    get_card_skill,
    get_card_tools,
)

# 工具函数
from app.skills.card.insight import (
    create_strategy_type_card,
    create_strategy_config_card,
    create_quick_trade_card,
    create_execution_result_card,
    create_clarification_card,
    create_risk_slider_param,
)

# 构建器
from app.skills.card.builder import (
    # 构建函数
    build_param,
    build_action,
    build_insight,
    generate_insight_id,
    # 验证函数
    validate_card_data,
    validate_insight_data,
    # 预定义选项
    LEVERAGE_OPTIONS,
    POSITION_SIZE_OPTIONS,
    TIMEFRAME_OPTIONS,
    STRATEGY_TYPE_OPTIONS,
    SIDE_OPTIONS,
    RISK_HEATMAP_ZONES,
)

__all__: List[str] = [
    # 技能类
    "CardSkill",
    "get_card_skill",
    "get_card_tools",
    # 工具函数
    "create_strategy_type_card",
    "create_strategy_config_card",
    "create_quick_trade_card",
    "create_execution_result_card",
    "create_clarification_card",
    "create_risk_slider_param",
    # 构建器
    "build_param",
    "build_action",
    "build_insight",
    "generate_insight_id",
    "validate_card_data",
    "validate_insight_data",
    # 预定义选项
    "LEVERAGE_OPTIONS",
    "POSITION_SIZE_OPTIONS",
    "TIMEFRAME_OPTIONS",
    "STRATEGY_TYPE_OPTIONS",
    "SIDE_OPTIONS",
    "RISK_HEATMAP_ZONES",
]

__version__ = "1.0.0"
