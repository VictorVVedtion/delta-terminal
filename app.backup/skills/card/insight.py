"""
InsightData 卡片生成工具

提供 LangChain 兼容的 @tool 装饰器函数，用于生成 A2UI 卡片。

核心卡片类型：
- STRATEGY_TYPE: 选择策略类型
- STRATEGY_CONFIG: 策略配置（仓位、杠杆、K线级别等）
- QUICK_TRADE: 快速交易确认
- EXECUTION_RESULT: 执行结果
- CLARIFICATION: 通用追问
"""

from typing import Any, Optional

from langchain_core.tools import tool

from app.schemas.insight import (
    ActionType,
    ActionVariant,
    ClarificationCategory,
    ClarificationInsight,
    ClarificationOption,
    InsightData,
    InsightType,
    ParamType,
)
from app.skills.card.builder import (
    build_action,
    build_insight,
    build_param,
    generate_insight_id,
    LEVERAGE_OPTIONS,
    POSITION_SIZE_OPTIONS,
    RISK_HEATMAP_ZONES,
    SIDE_OPTIONS,
    STRATEGY_TYPE_OPTIONS,
    TIMEFRAME_OPTIONS,
)


# =============================================================================
# 策略类型选择卡片
# =============================================================================


@tool
def create_strategy_type_card(
    options: Optional[list[dict]] = None,
    recommended: Optional[str] = None,
    collected_params: Optional[dict] = None,
    question: str = "请选择策略类型",
) -> dict[str, Any]:
    """
    创建策略类型选择卡片

    Args:
        options: 策略选项列表，每个选项包含:
            - id/value: 策略ID (如 "grid", "rsi_reversal")
            - label: 显示名称 (如 "网格策略")
            - description: 策略描述
        recommended: 推荐的策略ID
        collected_params: 已收集的参数（多步骤引导中使用）
        question: 提问文本

    Returns:
        dict: 包含 InsightData 结构的字典，可被前端渲染为交互式卡片
    """
    # 使用默认选项或传入的选项
    strategy_options = options or STRATEGY_TYPE_OPTIONS

    # 标记推荐选项
    if recommended:
        for opt in strategy_options:
            opt_id = opt.get("id") or opt.get("value")
            if opt_id == recommended:
                opt["recommended"] = True

    # 构建参数
    params = [
        build_param(
            id="strategy_type",
            label="策略类型",
            param_type=ParamType.BUTTON_GROUP,
            options=strategy_options,
            required=True,
            description="选择适合您交易风格的策略类型",
        )
    ]

    # 构建动作
    actions = [
        build_action(
            id="confirm",
            label="确认选择",
            action=ActionType.CONFIRM,
            variant=ActionVariant.PRIMARY,
        ),
        build_action(
            id="cancel",
            label="取消",
            action=ActionType.CANCEL,
            variant=ActionVariant.OUTLINE,
        ),
    ]

    # 构建 InsightData
    insight = build_insight(
        scenario=InsightType.STRATEGY_TYPE,
        title=question,
        description="选择策略类型是创建策略的第一步",
        params=params,
        actions=actions,
        collected_params=collected_params or {},
    )

    return insight.model_dump()


# =============================================================================
# 策略配置卡片
# =============================================================================


@tool
def create_strategy_config_card(
    strategy_type: str,
    symbol: str,
    params: Optional[list[dict]] = None,
    defaults: Optional[dict] = None,
    collected_params: Optional[dict] = None,
    current_price: Optional[float] = None,
    risk_preview: Optional[dict] = None,
) -> dict[str, Any]:
    """
    创建策略配置卡片

    Args:
        strategy_type: 策略类型 (如 "grid", "rsi_reversal")
        symbol: 交易对 (如 "BTC/USDT")
        params: 自定义参数列表，每个参数包含:
            - id: 参数ID
            - label: 显示标签
            - type: 控件类型 (slider, number, select, toggle, button_group)
            - min/max/step: 数值范围（用于slider/number）
            - options: 选项列表（用于select/button_group）
            - unit: 单位（如 "%", "USDT"）
        defaults: 默认值字典 {param_id: value}
        collected_params: 已收集的参数
        current_price: 当前价格（用于显示市场信息）
        risk_preview: 风险预览信息 {liquidation_price, risk_level, risk_warning}

    Returns:
        dict: InsightData 结构
    """
    defaults = defaults or {}
    collected_params = collected_params or {}

    # 构建参数列表
    insight_params = []

    if params:
        # 使用自定义参数
        for p in params:
            insight_params.append(
                build_param(
                    id=p.get("id", ""),
                    label=p.get("label", ""),
                    param_type=p.get("type", "number"),
                    value=defaults.get(p.get("id")),
                    default=defaults.get(p.get("id")),
                    min=p.get("min"),
                    max=p.get("max"),
                    step=p.get("step"),
                    unit=p.get("unit"),
                    options=p.get("options"),
                    description=p.get("description"),
                    level=p.get("level", 1),
                )
            )
    else:
        # 使用默认的策略配置参数
        insight_params = [
            build_param(
                id="size",
                label="仓位大小",
                param_type=ParamType.SELECT,
                value=defaults.get("size", 1000),
                options=POSITION_SIZE_OPTIONS,
                unit="USD",
                description="投入的资金金额",
            ),
            build_param(
                id="leverage",
                label="杠杆倍数",
                param_type=ParamType.SELECT,
                value=defaults.get("leverage", 5),
                options=LEVERAGE_OPTIONS,
                description="选择合适的杠杆倍数",
            ),
            build_param(
                id="timeframe",
                label="K线级别",
                param_type=ParamType.SELECT,
                value=defaults.get("timeframe", "15m"),
                options=TIMEFRAME_OPTIONS,
                description="策略分析的时间周期",
            ),
            build_param(
                id="stop_loss_percent",
                label="止损比例",
                param_type=ParamType.SLIDER,
                value=defaults.get("stop_loss_percent", 10),
                min=1,
                max=50,
                step=0.5,
                unit="%",
                level=2,
                description="亏损达到此比例时自动止损",
            ),
            build_param(
                id="take_profit_percent",
                label="止盈比例",
                param_type=ParamType.SLIDER,
                value=defaults.get("take_profit_percent", 20),
                min=5,
                max=200,
                step=1,
                unit="%",
                level=2,
                description="盈利达到此比例时自动止盈",
            ),
        ]

    # 构建动作
    actions = [
        build_action(
            id="confirm_config",
            label="确认配置",
            action=ActionType.CONFIRM,
            variant=ActionVariant.PRIMARY,
        ),
        build_action(
            id="cancel",
            label="取消",
            action=ActionType.CANCEL,
            variant=ActionVariant.OUTLINE,
        ),
    ]

    # 构建元数据
    metadata: dict[str, Any] = {
        "strategy_type": strategy_type,
        "symbol": symbol,
    }

    if current_price:
        metadata["market"] = {
            "price": current_price,
            "price_display": f"${current_price:,.2f}",
        }

    if risk_preview:
        metadata["risk_preview"] = risk_preview

    # 合并已收集的参数
    all_collected = {**collected_params, "strategy_type": strategy_type, "symbol": symbol}

    # 构建 InsightData
    insight = build_insight(
        scenario=InsightType.STRATEGY_CONFIG,
        title=f"{symbol} 策略配置",
        description=f"配置 {strategy_type} 策略参数",
        params=insight_params,
        actions=actions,
        collected_params=all_collected,
        metadata=metadata,
    )

    return insight.model_dump()


# =============================================================================
# 快速交易确认卡片
# =============================================================================


@tool
def create_quick_trade_card(
    symbol: str,
    side: str,
    margin: float,
    leverage: int,
    current_price: float,
    stop_loss: Optional[float] = None,
    take_profit: Optional[float] = None,
    liquidation_price: Optional[float] = None,
    risk_level: str = "medium",
) -> dict[str, Any]:
    """
    创建快速交易确认卡片

    Args:
        symbol: 交易对 (如 "BTC-PERP")
        side: 交易方向 ("long" 或 "short")
        margin: 保证金金额 (USDT)
        leverage: 杠杆倍数
        current_price: 当前价格
        stop_loss: 止损价格（可选）
        take_profit: 止盈价格（可选）
        liquidation_price: 预估强平价格（可选）
        risk_level: 风险等级 ("low", "medium", "high", "extreme")

    Returns:
        dict: InsightData 结构
    """
    # 计算预估仓位大小
    position_value = margin * leverage
    position_size = position_value / current_price if current_price > 0 else 0

    # 构建参数
    params = [
        build_param(
            id="symbol",
            label="交易对",
            param_type=ParamType.SELECT,
            value=symbol,
            options=[
                {"value": "BTC-PERP", "label": "BTC-PERP", "description": "比特币永续"},
                {"value": "ETH-PERP", "label": "ETH-PERP", "description": "以太坊永续"},
                {"value": "SOL-PERP", "label": "SOL-PERP", "description": "Solana永续"},
                {"value": "DOGE-PERP", "label": "DOGE-PERP", "description": "狗狗币永续"},
            ],
            description="选择要交易的永续合约",
        ),
        build_param(
            id="side",
            label="方向",
            param_type=ParamType.BUTTON_GROUP,
            value=side,
            options=SIDE_OPTIONS,
            description="选择做多还是做空",
        ),
        build_param(
            id="margin",
            label="保证金",
            param_type=ParamType.NUMBER,
            value=margin,
            min=10,
            max=100000,
            step=10,
            unit="USDT",
            description="投入的保证金金额",
        ),
        build_param(
            id="leverage",
            label="杠杆倍数",
            param_type=ParamType.SLIDER,
            value=leverage,
            min=1,
            max=50,
            step=1,
            unit="x",
            description="杠杆倍数 (1-50倍)",
        ),
        build_param(
            id="stop_loss_percent",
            label="止损比例",
            param_type=ParamType.SLIDER,
            value=stop_loss or 10,
            min=1,
            max=50,
            step=0.5,
            unit="%",
            level=2,
            description="亏损达到此比例时自动平仓",
        ),
        build_param(
            id="take_profit_percent",
            label="止盈比例",
            param_type=ParamType.SLIDER,
            value=take_profit or 20,
            min=5,
            max=200,
            step=1,
            unit="%",
            level=2,
            description="盈利达到此比例时自动平仓",
        ),
    ]

    # 构建动作
    actions = [
        build_action(
            id="confirm_trade",
            label="确认下单",
            action=ActionType.CONFIRM,
            variant=ActionVariant.PRIMARY,
            icon="check",
        ),
        build_action(
            id="cancel",
            label="取消",
            action=ActionType.CANCEL,
            variant=ActionVariant.OUTLINE,
        ),
    ]

    # 构建元数据
    side_text = "做多" if side == "long" else "做空"
    metadata = {
        "market": {
            "symbol": symbol,
            "price": current_price,
            "price_display": f"${current_price:,.2f}",
        },
        "params": {
            "side": side,
            "side_display": side_text,
            "margin": margin,
            "margin_display": f"${margin:,.0f}",
            "leverage": leverage,
            "leverage_display": f"{leverage}x",
            "position_size": round(position_size, 4),
            "position_value": round(position_value, 2),
        },
        "risk": {
            "liquidation_price": liquidation_price,
            "liquidation_display": f"${liquidation_price:,.2f}" if liquidation_price else None,
            "risk_level": risk_level,
        },
    }

    # 构建描述
    description = (
        f"**{symbol}** {side_text}\n"
        f"- 当前价格: ${current_price:,.2f}\n"
        f"- 保证金: ${margin:,.0f} USDT\n"
        f"- 杠杆: {leverage}x\n"
        f"- 预计仓位: {round(position_size, 4)} {symbol.replace('-PERP', '')}\n"
        f"- 预计总价值: ${position_value:,.2f}"
    )

    # 构建 InsightData
    insight = build_insight(
        scenario=InsightType.QUICK_TRADE,
        title=f"确认 {symbol} {side_text}",
        description=description,
        params=params,
        actions=actions,
        metadata=metadata,
    )

    return insight.model_dump()


# =============================================================================
# 执行结果卡片
# =============================================================================


@tool
def create_execution_result_card(
    success: bool,
    result_type: str = "trade",
    order_id: Optional[str] = None,
    executed_price: Optional[float] = None,
    message: str = "",
    details: Optional[dict] = None,
    strategy_prompt: Optional[str] = None,
) -> dict[str, Any]:
    """
    创建执行结果卡片

    Args:
        success: 是否执行成功
        result_type: 结果类型 ("trade", "strategy_created", "strategy_modified", "order_closed")
        order_id: 订单/策略ID
        executed_price: 成交价格
        message: 结果消息
        details: 详细信息字典
        strategy_prompt: 生成的策略 Prompt（用于策略创建结果）

    Returns:
        dict: InsightData 结构
    """
    details = details or {}

    # 构建参数（只读展示）
    params = []

    if order_id:
        params.append(
            build_param(
                id="order_id",
                label="订单ID" if result_type == "trade" else "策略ID",
                param_type=ParamType.INPUT,
                value=order_id,
                readonly=True,
            )
        )

    if executed_price:
        params.append(
            build_param(
                id="executed_price",
                label="成交价格",
                param_type=ParamType.NUMBER,
                value=executed_price,
                readonly=True,
                unit="USD",
            )
        )

    # 添加详情参数
    for key, value in details.items():
        if key not in ("order_id", "executed_price"):
            params.append(
                build_param(
                    id=key,
                    label=key.replace("_", " ").title(),
                    param_type=ParamType.INPUT,
                    value=str(value),
                    readonly=True,
                )
            )

    # 构建动作
    actions = [
        build_action(
            id="view_detail",
            label="查看详情",
            action=ActionType.SELECT,
            variant=ActionVariant.PRIMARY,
        ),
        build_action(
            id="close",
            label="返回",
            action=ActionType.CANCEL,
            variant=ActionVariant.OUTLINE,
        ),
    ]

    # 构建元数据
    metadata: dict[str, Any] = {
        "success": success,
        "result_type": result_type,
    }

    if strategy_prompt:
        metadata["strategy_prompt"] = strategy_prompt

    # 确定标题
    if success:
        title_map = {
            "trade": "交易执行成功",
            "strategy_created": "策略创建成功",
            "strategy_modified": "策略修改成功",
            "order_closed": "订单已平仓",
        }
    else:
        title_map = {
            "trade": "交易执行失败",
            "strategy_created": "策略创建失败",
            "strategy_modified": "策略修改失败",
            "order_closed": "平仓失败",
        }

    title = title_map.get(result_type, "执行完成" if success else "执行失败")

    # 构建 InsightData
    insight = build_insight(
        scenario=InsightType.EXECUTION_RESULT,
        title=title,
        description=message,
        params=params,
        actions=actions,
        metadata=metadata,
    )

    return insight.model_dump()


# =============================================================================
# 追问澄清卡片
# =============================================================================


@tool
def create_clarification_card(
    question: str,
    category: str = "general",
    options: Optional[list[dict]] = None,
    allow_custom: bool = True,
    custom_placeholder: Optional[str] = None,
    collected_params: Optional[dict] = None,
    remaining_questions: int = 0,
    context_hint: Optional[str] = None,
) -> dict[str, Any]:
    """
    创建追问澄清卡片

    Args:
        question: 追问问题
        category: 问题类别:
            - "trading_pair": 交易对选择
            - "strategy_type": 策略类型
            - "risk_preference": 风险偏好
            - "timeframe": 时间周期
            - "amount": 金额/仓位
            - "general": 通用追问
        options: 选项列表，每个选项包含:
            - id: 选项ID
            - label: 显示标签
            - description: 描述（可选）
            - recommended: 是否推荐（可选）
        allow_custom: 是否允许自定义输入
        custom_placeholder: 自定义输入的占位符
        collected_params: 已收集的参数
        remaining_questions: 预估剩余问题数
        context_hint: 上下文提示

    Returns:
        dict: ClarificationInsight 结构
    """
    # 转换分类
    try:
        clarification_category = ClarificationCategory(category)
    except ValueError:
        clarification_category = ClarificationCategory.GENERAL

    # 构建选项
    clarification_options = []
    if options:
        for opt in options:
            clarification_options.append(
                ClarificationOption(
                    id=opt.get("id", ""),
                    label=opt.get("label", ""),
                    description=opt.get("description"),
                    icon=opt.get("icon"),
                    recommended=opt.get("recommended", False),
                )
            )
    else:
        # 根据分类提供默认选项
        clarification_options = _get_default_options_for_category(clarification_category)

    # 构建动作
    actions = [
        build_action(
            id="confirm_selection",
            label="确认",
            action=ActionType.CONFIRM,
            variant=ActionVariant.PRIMARY,
        ),
        build_action(
            id="cancel",
            label="取消",
            action=ActionType.CANCEL,
            variant=ActionVariant.OUTLINE,
        ),
    ]

    # 构建 ClarificationInsight
    insight = ClarificationInsight(
        id=generate_insight_id(),
        scenario=InsightType.CLARIFICATION,
        title="需要更多信息",
        description=context_hint,
        params=[],
        actions=actions,
        collected_params=collected_params or {},
        question=question,
        category=clarification_category,
        options=clarification_options,
        allow_custom_input=allow_custom,
        custom_input_placeholder=custom_placeholder or "或输入其他选项...",
        remaining_questions=remaining_questions,
    )

    return insight.model_dump()


def _get_default_options_for_category(category: ClarificationCategory) -> list[ClarificationOption]:
    """根据分类获取默认选项"""
    default_options: dict[ClarificationCategory, list[dict[str, Any]]] = {
        ClarificationCategory.TRADING_PAIR: [
            {"id": "btc", "label": "BTC/USDT", "description": "比特币", "recommended": True},
            {"id": "eth", "label": "ETH/USDT", "description": "以太坊"},
            {"id": "sol", "label": "SOL/USDT", "description": "Solana"},
        ],
        ClarificationCategory.STRATEGY_TYPE: [
            {"id": "trend", "label": "趋势跟踪", "description": "顺势交易"},
            {"id": "grid", "label": "网格交易", "description": "区间震荡"},
            {"id": "rsi", "label": "RSI反转", "description": "超买超卖"},
        ],
        ClarificationCategory.RISK_PREFERENCE: [
            {"id": "low", "label": "低风险", "description": "稳健为主"},
            {"id": "medium", "label": "中等风险", "description": "平衡收益与风险", "recommended": True},
            {"id": "high", "label": "高风险", "description": "追求高收益"},
        ],
        ClarificationCategory.TIMEFRAME: [
            {"id": "15m", "label": "15分钟", "description": "短线交易"},
            {"id": "1h", "label": "1小时", "description": "日内交易", "recommended": True},
            {"id": "4h", "label": "4小时", "description": "波段交易"},
            {"id": "1d", "label": "日线", "description": "趋势交易"},
        ],
        ClarificationCategory.AMOUNT: [
            {"id": "500", "label": "$500", "description": "小额测试"},
            {"id": "1000", "label": "$1,000", "description": "标准仓位", "recommended": True},
            {"id": "2000", "label": "$2,000", "description": "中等仓位"},
            {"id": "5000", "label": "$5,000", "description": "较大仓位"},
        ],
    }

    options_data = default_options.get(category, [])
    return [
        ClarificationOption(
            id=opt["id"],
            label=opt["label"],
            description=opt.get("description"),
            icon=opt.get("icon"),
            recommended=opt.get("recommended", False),
        )
        for opt in options_data
    ]


# =============================================================================
# 辅助工具
# =============================================================================


@tool
def create_risk_slider_param(
    id: str = "risk_level",
    label: str = "风险等级",
    value: int = 50,
) -> dict[str, Any]:
    """
    创建风险等级热力图滑块参数

    Args:
        id: 参数ID
        label: 显示标签
        value: 当前值 (0-100)

    Returns:
        dict: InsightParam 结构
    """
    param = build_param(
        id=id,
        label=label,
        param_type=ParamType.HEATMAP_SLIDER,
        value=value,
        min=0,
        max=100,
        step=1,
        heatmap_zones=RISK_HEATMAP_ZONES,
        description="调整您可接受的风险水平",
    )
    return param.model_dump()
