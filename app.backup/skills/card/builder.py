"""
A2UI 卡片构建辅助函数

提供构建 InsightParam、InsightAction 和验证卡片数据的辅助函数。
"""

from datetime import datetime
from typing import Any, Optional, Union
import uuid

from app.schemas.insight import (
    ActionType,
    ActionVariant,
    HeatmapZone,
    InsightAction,
    InsightData,
    InsightParam,
    InsightType,
    ParamOption,
    ParamType,
)


def generate_insight_id() -> str:
    """生成唯一的 Insight ID"""
    return f"insight_{int(datetime.now().timestamp() * 1000)}_{uuid.uuid4().hex[:9]}"


def build_param(
    id: str,
    label: str,
    param_type: Union[str, ParamType],
    *,
    value: Optional[Any] = None,
    default: Optional[Any] = None,
    min: Optional[float] = None,
    max: Optional[float] = None,
    step: Optional[float] = None,
    unit: Optional[str] = None,
    precision: Optional[int] = None,
    options: Optional[list[dict[str, Any]]] = None,
    heatmap_zones: Optional[list[dict[str, Any]]] = None,
    required: bool = False,
    description: Optional[str] = None,
    placeholder: Optional[str] = None,
    disabled: bool = False,
    readonly: bool = False,
    hidden: bool = False,
    level: int = 1,
    group: Optional[str] = None,
) -> InsightParam:
    """
    构建参数定义

    Args:
        id: 参数唯一标识符
        label: 显示标签
        param_type: 控件类型 (slider, number, select, toggle, button_group, etc.)
        value: 当前值
        default: 默认值
        min: 最小值 (用于 slider/number)
        max: 最大值 (用于 slider/number)
        step: 步进值 (用于 slider/number)
        unit: 单位后缀 (如 '%', 'USDT')
        precision: 小数精度
        options: 选项列表 (用于 select/button_group)
        heatmap_zones: 热力图区域 (用于 heatmap_slider)
        required: 是否必填
        description: 帮助文本/提示
        placeholder: 占位符文本
        disabled: 是否禁用
        readonly: 是否只读
        hidden: 是否隐藏
        level: 显示级别 (1=核心, 2=高级)
        group: 参数分组名称

    Returns:
        InsightParam: 构建好的参数对象
    """
    # 转换 param_type 为枚举
    if isinstance(param_type, str):
        param_type = ParamType(param_type)

    # 构建选项列表
    param_options = None
    if options:
        param_options = [
            ParamOption(
                value=opt.get("value", opt.get("id", "")),
                label=opt.get("label", ""),
                description=opt.get("description"),
                icon=opt.get("icon"),
                disabled=opt.get("disabled", False),
            )
            for opt in options
        ]

    # 构建热力图区域
    param_heatmap_zones = None
    if heatmap_zones:
        param_heatmap_zones = [
            HeatmapZone(
                start=zone.get("start", 0),
                end=zone.get("end", 100),
                color=zone.get("color", "gray"),
                label=zone.get("label", ""),
            )
            for zone in heatmap_zones
        ]

    return InsightParam(
        id=id,
        label=label,
        type=param_type,
        value=value,
        default=default,
        min=min,
        max=max,
        step=step,
        unit=unit,
        precision=precision,
        options=param_options,
        heatmap_zones=param_heatmap_zones,
        required=required,
        description=description,
        placeholder=placeholder,
        disabled=disabled,
        readonly=readonly,
        hidden=hidden,
        level=level,
        group=group,
    )


def build_action(
    id: str,
    label: str,
    action: Union[str, ActionType],
    *,
    variant: Union[str, ActionVariant] = ActionVariant.DEFAULT,
    disabled: bool = False,
    icon: Optional[str] = None,
    tooltip: Optional[str] = None,
) -> InsightAction:
    """
    构建动作按钮

    Args:
        id: 动作唯一标识符
        label: 按钮标签
        action: 动作类型 (confirm, cancel, select, submit, reset)
        variant: 视觉样式 (default, primary, secondary, destructive, outline, ghost)
        disabled: 是否禁用
        icon: 图标名称
        tooltip: 提示文本

    Returns:
        InsightAction: 构建好的动作对象
    """
    # 转换为枚举
    if isinstance(action, str):
        action = ActionType(action)
    if isinstance(variant, str):
        variant = ActionVariant(variant)

    return InsightAction(
        id=id,
        label=label,
        action=action,
        variant=variant,
        disabled=disabled,
        icon=icon,
        tooltip=tooltip,
    )


def build_insight(
    scenario: Union[str, InsightType],
    title: str,
    *,
    id: Optional[str] = None,
    description: Optional[str] = None,
    params: Optional[list[InsightParam]] = None,
    actions: Optional[list[InsightAction]] = None,
    collected_params: Optional[dict[str, Any]] = None,
    metadata: Optional[dict[str, Any]] = None,
) -> InsightData:
    """
    构建 InsightData

    Args:
        scenario: 卡片场景类型
        title: 卡片标题
        id: 唯一标识符 (自动生成)
        description: 详细描述
        params: 参数列表
        actions: 动作按钮列表
        collected_params: 已收集的参数
        metadata: 附加元数据

    Returns:
        InsightData: 构建好的 Insight 对象
    """
    # 转换 scenario 为枚举
    if isinstance(scenario, str):
        scenario = InsightType(scenario)

    return InsightData(
        id=id or generate_insight_id(),
        scenario=scenario,
        title=title,
        description=description,
        params=params or [],
        actions=actions or [],
        collected_params=collected_params or {},
        metadata=metadata or {},
    )


def validate_card_data(card: dict[str, Any]) -> tuple[bool, list[str]]:
    """
    验证卡片数据格式

    Args:
        card: 卡片数据字典

    Returns:
        tuple[bool, list[str]]: (是否有效, 错误消息列表)
    """
    errors: list[str] = []

    # 必填字段检查
    required_fields = ["scenario", "title"]
    for field in required_fields:
        if field not in card or card[field] is None:
            errors.append(f"Missing required field: {field}")

    # 验证 scenario
    if "scenario" in card:
        scenario = card["scenario"]
        try:
            if isinstance(scenario, str):
                InsightType(scenario)
        except ValueError:
            errors.append(f"Invalid scenario: {scenario}")

    # 验证 params
    if "params" in card and card["params"]:
        for i, param in enumerate(card["params"]):
            if not isinstance(param, dict):
                errors.append(f"params[{i}] must be a dictionary")
                continue

            if "id" not in param:
                errors.append(f"params[{i}] missing 'id' field")
            if "label" not in param:
                errors.append(f"params[{i}] missing 'label' field")
            if "type" not in param:
                errors.append(f"params[{i}] missing 'type' field")
            elif param["type"] not in [pt.value for pt in ParamType]:
                errors.append(f"params[{i}] has invalid type: {param['type']}")

    # 验证 actions
    if "actions" in card and card["actions"]:
        for i, action in enumerate(card["actions"]):
            if not isinstance(action, dict):
                errors.append(f"actions[{i}] must be a dictionary")
                continue

            if "id" not in action:
                errors.append(f"actions[{i}] missing 'id' field")
            if "label" not in action:
                errors.append(f"actions[{i}] missing 'label' field")
            if "action" not in action:
                errors.append(f"actions[{i}] missing 'action' field")

    return len(errors) == 0, errors


def validate_insight_data(insight: InsightData) -> tuple[bool, list[str]]:
    """
    验证 InsightData 对象

    Args:
        insight: InsightData 对象

    Returns:
        tuple[bool, list[str]]: (是否有效, 错误消息列表)
    """
    errors: list[str] = []

    # 验证 ID
    if not insight.id:
        errors.append("InsightData must have an id")

    # 验证 title
    if not insight.title or not insight.title.strip():
        errors.append("InsightData must have a non-empty title")

    # 验证参数
    for i, param in enumerate(insight.params):
        # 检查选项类型参数是否有选项
        if param.type in (ParamType.SELECT, ParamType.BUTTON_GROUP):
            if not param.options:
                errors.append(f"params[{i}] ({param.id}) requires options")

        # 检查数值类型参数的范围
        if param.type in (ParamType.SLIDER, ParamType.NUMBER):
            if param.min is not None and param.max is not None:
                if param.min > param.max:
                    errors.append(
                        f"params[{i}] ({param.id}): min ({param.min}) > max ({param.max})"
                    )

        # 检查热力图滑块是否有区域定义
        if param.type == ParamType.HEATMAP_SLIDER:
            if not param.heatmap_zones:
                errors.append(f"params[{i}] ({param.id}) requires heatmap_zones")

    return len(errors) == 0, errors


# =============================================================================
# 预定义的通用选项
# =============================================================================

LEVERAGE_OPTIONS = [
    {"value": 2, "label": "2x", "description": "保守"},
    {"value": 3, "label": "3x", "description": "稳健"},
    {"value": 5, "label": "5x", "description": "标准"},
    {"value": 10, "label": "10x", "description": "进取"},
    {"value": 20, "label": "20x", "description": "激进"},
]

POSITION_SIZE_OPTIONS = [
    {"value": 500, "label": "$500"},
    {"value": 1000, "label": "$1,000"},
    {"value": 2000, "label": "$2,000"},
    {"value": 3000, "label": "$3,000"},
    {"value": 5000, "label": "$5,000"},
]

TIMEFRAME_OPTIONS = [
    {"value": "1m", "label": "1分钟"},
    {"value": "5m", "label": "5分钟"},
    {"value": "15m", "label": "15分钟"},
    {"value": "1h", "label": "1小时"},
    {"value": "4h", "label": "4小时"},
    {"value": "1d", "label": "日线"},
]

STRATEGY_TYPE_OPTIONS = [
    {"value": "trend_following", "label": "趋势跟踪", "description": "顺势开仓，趋势反转止盈"},
    {"value": "grid", "label": "网格交易", "description": "价格区间内高抛低吸"},
    {"value": "rsi_reversal", "label": "RSI反转", "description": "超买超卖信号交易"},
    {"value": "dca", "label": "定投策略", "description": "定期定额买入"},
]

SIDE_OPTIONS = [
    {"value": "long", "label": "做多", "description": "看涨"},
    {"value": "short", "label": "做空", "description": "看跌"},
]

RISK_HEATMAP_ZONES = [
    {"start": 0, "end": 25, "color": "green", "label": "低风险"},
    {"start": 25, "end": 50, "color": "yellow", "label": "中等风险"},
    {"start": 50, "end": 75, "color": "orange", "label": "高风险"},
    {"start": 75, "end": 100, "color": "red", "label": "极高风险"},
]
