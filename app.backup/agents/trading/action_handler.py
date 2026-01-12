"""
A2UI Action 处理器

处理前端发送的 action 输入，将 A2UI 卡片交互转换为自然语言和结构化参数。

支持的 Action 类型：

追问类卡片 (收集信息):
- select: 用户选择了一个选项
- confirm_selection: 用户确认当前选择，进入下一步
- input: 用户输入了自定义值

配置类卡片:
- confirm_config: 用户确认策略配置 → 直接返回 EXECUTION_RESULT

确认类卡片 (执行操作):
- confirm: 用户确认执行 (QUICK_TRADE)
- execute: 用户执行操作

通用:
- cancel: 用户取消操作
- close: 关闭结果面板
- back: 返回上一步
"""

import logging
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Union

logger = logging.getLogger(__name__)


@dataclass
class ActionResult:
    """Action 处理结果"""

    action: str  # 原始 action 类型
    content: str  # 转换后的自然语言内容
    collected_params: Dict[str, Any]  # 收集到的参数
    is_cancel: bool = False  # 是否取消操作
    is_confirmation: bool = False  # 是否确认操作
    is_back: bool = False  # 是否返回上一步
    # 直接返回的响应（跳过 LLM）
    direct_response: Optional[Dict[str, Any]] = field(default=None)


class ActionHandler:
    """
    A2UI Action 处理器

    将前端的 action 输入转换为:
    1. 自然语言内容 (给 LLM)
    2. 结构化参数 (更新 TaskState)
    3. 直接响应 (跳过 LLM，如 confirm_config)

    Example:
        handler = ActionHandler()

        # 检查是否为 action 输入
        if handler.is_action_input(user_input):
            result = handler.process(user_input)
            if result.direct_response:
                return result.direct_response
            # 继续 LLM 处理...
    """

    def __init__(self, language: str = "zh") -> None:
        """
        初始化处理器

        Args:
            language: 默认语言
        """
        self._language = language

    def is_action_input(self, user_input: Union[str, Dict[str, Any]]) -> bool:
        """
        检查是否为 A2UI action 输入

        Args:
            user_input: 用户输入

        Returns:
            是否为 action 输入
        """
        return isinstance(user_input, dict) and "action" in user_input

    def process(self, user_input: Dict[str, Any]) -> ActionResult:
        """
        处理 action 输入

        Args:
            user_input: 前端发送的 action 数据
                - action: action 类型
                - payload: action 数据

        Returns:
            ActionResult 包含处理后的内容和参数
        """
        action = user_input.get("action", "")
        payload = user_input.get("payload", {})
        collected_params = dict(payload.get("collected_params", {}))

        logger.debug(f"[ActionHandler] 处理 action: {action}, payload: {payload}")

        # 根据 action 类型分发处理
        handlers = {
            "select": self._handle_select,
            "confirm_selection": self._handle_confirm_selection,
            "input": self._handle_input,
            "confirm_config": self._handle_confirm_config,
            "confirm": self._handle_confirm,
            "execute": self._handle_execute,
            "view_detail": self._handle_view_detail,
            "close": self._handle_close,
            "cancel": self._handle_cancel,
            "back": self._handle_back,
        }

        handler = handlers.get(action)
        if handler:
            return handler(action, payload, collected_params)

        # 未知 action
        logger.warning(f"[ActionHandler] 未知 action 类型: {action}")
        return ActionResult(
            action=action,
            content=f"用户操作: {action}",
            collected_params=collected_params,
        )

    # =========================================================================
    # Action 处理方法
    # =========================================================================

    def _handle_select(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理选择操作 (CLARIFICATION)

        用户从选项中选择了一个值。
        """
        category = payload.get("category", "参数")
        value = payload.get("value", "")
        label = payload.get("label", value)

        # 将选择的值加入 collected_params
        if category and value is not None:
            collected_params[category] = value

        return ActionResult(
            action=action,
            content=f"用户选择了 {category}: {label}",
            collected_params=collected_params,
        )

    def _handle_confirm_selection(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理确认选择操作 (CLARIFICATION 继续下一步)

        用户确认当前选择，准备进入下一个参数收集。
        """
        return ActionResult(
            action=action,
            content=f"用户确认了选择，已收集参数: {collected_params}",
            collected_params=collected_params,
            is_confirmation=True,
        )

    def _handle_input(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理自定义输入

        用户输入了自定义值而非选择预设选项。
        """
        category = payload.get("category", "参数")
        value = payload.get("value", "")

        if category and value is not None:
            collected_params[category] = value

        return ActionResult(
            action=action,
            content=f"用户输入了 {category}: {value}",
            collected_params=collected_params,
        )

    def _handle_confirm_config(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理策略配置确认 (STRATEGY_CONFIG)

        用户确认策略配置，直接生成 EXECUTION_RESULT，跳过 LLM。
        """
        strategy_type = collected_params.get("strategy_type", "unknown")
        symbol = collected_params.get("symbol", "BTC-PERP")

        # 生成策略 Prompt
        strategy_prompt = self._generate_strategy_prompt(strategy_type, collected_params)

        # 构建执行结果卡片
        result_card = {
            "type": "EXECUTION_RESULT",
            "success": True,
            "result_type": "strategy_created",
            "title": self._get_text("strategy_created_title"),
            "result_id": f"strategy_{hash(str(collected_params)) % 10000}",
            "details": collected_params,
            "summary": self._build_strategy_summary(collected_params),
            "strategy_prompt": strategy_prompt,
        }

        return ActionResult(
            action=action,
            content=f"用户确认创建 {strategy_type} 策略",
            collected_params=collected_params,
            is_confirmation=True,
            direct_response={
                "message": self._get_text("strategy_created_message"),
                "a2ui_messages": [result_card],
                "require_confirmation": False,
                "is_complete": True,
                "final_params": collected_params,
            },
        )

    def _handle_confirm(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理确认交易操作 (QUICK_TRADE)

        用户确认执行交易。
        """
        return ActionResult(
            action=action,
            content="用户确认执行交易",
            collected_params=collected_params,
            is_confirmation=True,
        )

    def _handle_execute(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理执行操作

        用户点击执行按钮。
        """
        operation = payload.get("operation", "execute")
        return ActionResult(
            action=action,
            content=f"用户执行操作: {operation}",
            collected_params=collected_params,
            is_confirmation=True,
        )

    def _handle_view_detail(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理查看详情操作 (EXECUTION_RESULT)
        """
        result_id = payload.get("result_id", "")
        return ActionResult(
            action=action,
            content=f"用户查看详情: {result_id}",
            collected_params={},
        )

    def _handle_close(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理关闭/返回首页操作
        """
        return ActionResult(
            action=action,
            content="用户关闭面板",
            collected_params={},
            is_cancel=False,
        )

    def _handle_cancel(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理取消操作
        """
        return ActionResult(
            action=action,
            content="用户取消了操作",
            collected_params={},
            is_cancel=True,
        )

    def _handle_back(
        self,
        action: str,
        payload: Dict[str, Any],
        collected_params: Dict[str, Any],
    ) -> ActionResult:
        """
        处理返回上一步操作
        """
        # 移除最后一个收集的参数
        if collected_params:
            # 可以根据 payload 中的 step 信息决定移除哪个参数
            pass

        return ActionResult(
            action=action,
            content="用户返回上一步",
            collected_params=collected_params,
            is_back=True,
        )

    # =========================================================================
    # 辅助方法
    # =========================================================================

    def normalize_input(self, user_input: Union[str, Dict[str, Any]]) -> str:
        """
        标准化用户输入为自然语言

        如果是 action 输入，转换为自然语言描述。
        如果是字符串，直接返回。

        Args:
            user_input: 用户输入

        Returns:
            自然语言字符串
        """
        if self.is_action_input(user_input):
            result = self.process(user_input)  # type: ignore
            return result.content
        return str(user_input)

    def _generate_strategy_prompt(
        self,
        strategy_type: str,
        params: Dict[str, Any],
    ) -> str:
        """
        生成策略执行 Prompt

        Args:
            strategy_type: 策略类型
            params: 策略参数

        Returns:
            策略 Prompt 字符串
        """
        symbol = params.get("symbol", "BTC-PERP")
        size = params.get("size", 1000)
        leverage = params.get("leverage", 5)
        timeframe = params.get("timeframe", "15m")
        scan_interval = params.get("scan_interval", "5m")

        if strategy_type == "grid":
            return f"""
网格交易策略 - {symbol}
仓位: ${size} | 杠杆: {leverage}x
K线周期: {timeframe} | 扫描间隔: {scan_interval}

网格参数:
- 网格数量: {params.get('grid_count', 10)}
- 价格区间: {params.get('price_range', '自动计算')}
            """.strip()

        elif strategy_type == "rsi_reversal":
            return f"""
RSI 反转策略 - {symbol}
仓位: ${size} | 杠杆: {leverage}x
K线周期: {timeframe} | 扫描间隔: {scan_interval}

RSI 参数:
- RSI 周期: {params.get('rsi_period', 14)}
- 超卖阈值: {params.get('rsi_oversold', 30)}
- 超买阈值: {params.get('rsi_overbought', 70)}
            """.strip()

        elif strategy_type == "trend_following":
            return f"""
趋势跟踪策略 - {symbol}
仓位: ${size} | 杠杆: {leverage}x
K线周期: {timeframe} | 扫描间隔: {scan_interval}

趋势参数:
- 快速均线: {params.get('fast_ma', 10)}
- 慢速均线: {params.get('slow_ma', 20)}
            """.strip()

        else:
            return f"""
交易策略 - {symbol}
类型: {strategy_type}
仓位: ${size} | 杠杆: {leverage}x
            """.strip()

    def _build_strategy_summary(self, params: Dict[str, Any]) -> str:
        """
        构建策略摘要

        Args:
            params: 策略参数

        Returns:
            摘要字符串
        """
        parts = []

        if params.get("symbol"):
            parts.append(f"交易对: {params['symbol']}")

        if params.get("strategy_type"):
            type_display = {
                "grid": "网格交易",
                "rsi_reversal": "RSI反转",
                "dca": "定投策略",
                "trend_following": "趋势跟踪",
                "paper_trading": "模拟交易",
            }
            parts.append(
                f"类型: {type_display.get(params['strategy_type'], params['strategy_type'])}"
            )

        if params.get("size"):
            parts.append(f"仓位: ${params['size']:,}")

        if params.get("leverage"):
            parts.append(f"杠杆: {params['leverage']}x")

        if params.get("timeframe"):
            parts.append(f"K线: {params['timeframe']}")

        if params.get("scan_interval"):
            parts.append(f"扫描: {params['scan_interval']}")

        return "\n".join(parts)

    def _get_text(self, key: str) -> str:
        """
        获取多语言文本

        Args:
            key: 文本键

        Returns:
            对应语言的文本
        """
        texts = {
            "zh": {
                "strategy_created_title": "策略创建成功",
                "strategy_created_message": "策略创建成功！",
                "trade_executed_title": "交易执行成功",
                "cancelled": "已取消",
            },
            "en": {
                "strategy_created_title": "Strategy Created",
                "strategy_created_message": "Strategy created successfully!",
                "trade_executed_title": "Trade Executed",
                "cancelled": "Cancelled",
            },
        }

        lang_texts = texts.get(self._language, texts["zh"])
        return lang_texts.get(key, key)


# =============================================================================
# 导出
# =============================================================================

__all__ = [
    "ActionHandler",
    "ActionResult",
]
