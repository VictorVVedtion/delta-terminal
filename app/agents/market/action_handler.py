"""
A2UI Action 处理器

处理前端发送的 action 输入:

追问类卡片 (收集信息):
- select: 用户选择了一个选项
- confirm_selection: 用户确认当前选择，进入下一步

配置类卡片:
- confirm_config: 用户确认策略配置 → 直接返回 EXECUTION_RESULT（含 strategy_prompt）

确认类卡片 (执行操作):
- confirm: 用户确认执行 (QUICK_TRADE)

通用:
- cancel: 用户取消操作
- close: 关闭结果面板
"""

from dataclasses import dataclass, field
from typing import Any


@dataclass
class ActionResult:
    """Action 处理结果"""

    action: str  # 原始 action 类型
    content: str  # 转换后的自然语言内容
    collected_params: dict[str, Any]  # 收集到的参数
    is_cancel: bool = False  # 是否取消操作
    is_confirmation: bool = False  # 是否确认操作
    # 直接返回的响应（跳过 LLM）
    direct_response: dict[str, Any] | None = field(default=None)


class ActionHandler:
    """
    A2UI Action 处理器

    将前端的 action 输入转换为:
    1. 自然语言内容 (给 LLM)
    2. 结构化参数 (更新 TaskState)
    """

    def is_action_input(self, user_input: str | dict[str, Any]) -> bool:
        """检查是否为 A2UI action 输入"""
        return isinstance(user_input, dict) and "action" in user_input

    def process(self, user_input: dict[str, Any]) -> ActionResult:
        """
        处理 action 输入

        Args:
            user_input: 前端发送的 action 数据

        Returns:
            ActionResult 包含处理后的内容和参数
        """
        action = user_input.get("action", "")
        payload = user_input.get("payload", {})
        collected_params = dict(payload.get("collected_params", {}))

        # 根据 action 类型处理
        if action == "select":
            return self._handle_select(action, payload, collected_params)

        elif action == "confirm_selection":
            return self._handle_confirm_selection(action, collected_params)

        elif action == "confirm_config":
            # 策略配置确认 → 直接生成 EXECUTION_RESULT
            return self._handle_confirm_config(action, collected_params)

        elif action == "confirm":
            return self._handle_confirm(action, collected_params)

        elif action == "view_detail":
            return self._handle_view_detail(action, payload)

        elif action == "close":
            return self._handle_close(action)

        elif action == "cancel":
            return self._handle_cancel(action)

        # 未知 action
        return ActionResult(
            action=action,
            content=f"用户输入: {user_input}",
            collected_params=collected_params,
        )

    def _handle_select(
        self,
        action: str,
        payload: dict[str, Any],
        collected_params: dict[str, Any],
    ) -> ActionResult:
        """处理选择操作 (CLARIFICATION)"""
        category = payload.get("category", "参数")
        value = payload.get("value", "")

        # 将选择的值加入 collected_params
        if category and value is not None:
            collected_params[category] = value

        return ActionResult(
            action=action,
            content=f"用户选择了 {category}: {value}",
            collected_params=collected_params,
        )

    def _handle_confirm_selection(
        self,
        action: str,
        collected_params: dict[str, Any],
    ) -> ActionResult:
        """处理确认选择操作 (CLARIFICATION 继续下一步)"""
        return ActionResult(
            action=action,
            content=f"用户确认了选择，已收集参数: {collected_params}",
            collected_params=collected_params,
            is_confirmation=True,
        )

    def _handle_confirm_config(
        self,
        action: str,
        collected_params: dict[str, Any],
    ) -> ActionResult:
        """
        处理策略配置确认 (STRATEGY_CONFIG)

        直接生成 EXECUTION_RESULT，包含 strategy_prompt，跳过 LLM
        """
        from app.agents.market.cards import CardBuilder
        from app.agents.market.strategy_prompts import generate_strategy_prompt

        strategy_type = collected_params.get("strategy_type", "")

        # 生成策略 Prompt
        try:
            strategy_prompt = generate_strategy_prompt(strategy_type, collected_params)
        except Exception as e:
            strategy_prompt = f"策略生成失败: {e}"

        # TODO: 保存策略到数据库
        # strategy_id = await strategy_repository.create({
        #     "user_id": user_id,
        #     "symbol": collected_params.get("symbol"),
        #     "strategy_type": strategy_type,
        #     "config": collected_params,
        #     "prompt": strategy_prompt,
        #     "status": "active",
        #     "scan_interval": collected_params.get("scan_interval", "5m"),
        # })

        # 构建 EXECUTION_RESULT 卡片
        builder = CardBuilder(language="zh")
        result_card = builder.build("EXECUTION_RESULT", {
            "success": True,
            "result_type": "strategy_created",
            "title": "策略创建成功",
            "result_id": f"strategy_{hash(str(collected_params)) % 10000}",
            "details": collected_params,
            "summary": self._build_strategy_summary(collected_params),
            "strategy_prompt": strategy_prompt,
        })

        # 返回直接响应，跳过 LLM
        return ActionResult(
            action=action,
            content=f"用户确认创建{strategy_type}策略",
            collected_params=collected_params,
            is_confirmation=True,
            direct_response={
                "message": "策略创建成功！",
                "a2ui_messages": [result_card],
                "require_confirmation": False,
                "is_complete": True,
                "final_params": collected_params,
            },
        )

    def _build_strategy_summary(self, params: dict[str, Any]) -> str:
        """构建策略摘要"""
        parts = []
        if params.get("symbol"):
            parts.append(f"交易对: {params['symbol']}")
        if params.get("strategy_type"):
            type_display = {
                "grid": "网格交易",
                "rsi_reversal": "RSI反转",
                "dca": "定投策略",
                "trend_following": "趋势跟踪",
            }
            parts.append(f"类型: {type_display.get(params['strategy_type'], params['strategy_type'])}")
        if params.get("size"):
            parts.append(f"仓位: ${params['size']:,}")
        if params.get("leverage"):
            parts.append(f"杠杆: {params['leverage']}x")
        if params.get("timeframe"):
            parts.append(f"K线: {params['timeframe']}")
        if params.get("scan_interval"):
            parts.append(f"扫描: {params['scan_interval']}")
        return "\n".join(parts)

    def _handle_confirm(
        self,
        action: str,
        collected_params: dict[str, Any],
    ) -> ActionResult:
        """处理确认交易操作 (QUICK_TRADE)"""
        return ActionResult(
            action=action,
            content="用户确认执行交易",
            collected_params=collected_params,
            is_confirmation=True,
        )

    def _handle_view_detail(
        self,
        action: str,
        payload: dict[str, Any],
    ) -> ActionResult:
        """处理查看详情操作 (EXECUTION_RESULT)"""
        result_id = payload.get("result_id", "")
        return ActionResult(
            action=action,
            content=f"用户查看详情: {result_id}",
            collected_params={},
        )

    def _handle_close(self, action: str) -> ActionResult:
        """处理关闭/返回首页操作 (EXECUTION_RESULT)"""
        return ActionResult(
            action=action,
            content="用户关闭结果面板，返回首页",
            collected_params={},
            is_cancel=False,  # 这是正常关闭，不是取消
        )

    def _handle_cancel(self, action: str) -> ActionResult:
        """处理取消操作"""
        return ActionResult(
            action=action,
            content="用户取消了操作",
            collected_params={},
            is_cancel=True,
        )

    def normalize_input(self, user_input: str | dict[str, Any]) -> str:
        """
        标准化用户输入为自然语言

        如果是 action 输入，转换为自然语言描述
        如果是字符串，直接返回
        """
        if self.is_action_input(user_input):
            result = self.process(user_input)  # type: ignore
            return result.content
        return str(user_input)
