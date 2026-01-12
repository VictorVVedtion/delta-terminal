"""
风险计算 Skill

提供爆仓价计算、止盈止损建议等风险管理能力
"""

from typing import Any, Callable, Literal

from langchain_core.tools import tool

from app.skills.base import BaseSkill
from app.skills.registry import register_skill


@register_skill
class RiskSkill(BaseSkill):
    """
    风险计算 Skill

    提供：
    - 爆仓价格计算
    - 止盈止损建议
    - 风险等级评估
    - 风险警告生成

    Example:
        skill = RiskSkill()
        tools = skill.get_tools()
    """

    name = "risk"
    description = "风险计算（爆仓价、止盈止损建议、风险等级）"

    def get_tools(self) -> list[Callable]:
        """获取所有风险计算工具"""
        return [
            self._make_liquidation_tool(),
            self._make_tp_sl_tool(),
        ]

    def _make_liquidation_tool(self) -> Callable:
        """创建爆仓价计算工具"""

        @tool
        def calculate_liquidation(
            entry_price: float,
            leverage: int,
            side: Literal["long", "short"],
            maintenance_margin: float = 0.005,
        ) -> dict[str, Any]:
            """
            计算爆仓价格

            Args:
                entry_price: 入场价格
                leverage: 杠杆倍数
                side: 方向 ("long" 或 "short")
                maintenance_margin: 维持保证金率，默认 0.5%

            Returns:
                包含爆仓价格和爆仓距离的字典
            """
            if side == "long":
                liquidation_price = entry_price * (
                    1 - (1 / leverage) + maintenance_margin
                )
                distance_pct = (entry_price - liquidation_price) / entry_price * 100
            else:
                liquidation_price = entry_price * (
                    1 + (1 / leverage) - maintenance_margin
                )
                distance_pct = (liquidation_price - entry_price) / entry_price * 100

            return {
                "entry_price": round(entry_price, 2),
                "liquidation_price": round(liquidation_price, 2),
                "liquidation_distance_pct": round(distance_pct, 2),
                "leverage": leverage,
                "side": side,
            }

        return calculate_liquidation

    def _make_tp_sl_tool(self) -> Callable:
        """创建止盈止损建议工具"""

        @tool
        def suggest_tp_sl(
            entry_price: float,
            leverage: int,
            side: Literal["long", "short"],
        ) -> dict[str, Any]:
            """
            建议止盈止损价格

            根据杠杆倍数自动调整止盈止损比例：
            - 1-5x: 止盈 10%, 止损 5%
            - 6-10x: 止盈 5%, 止损 3%
            - 11-25x: 止盈 3%, 止损 2%
            - 26-100x: 止盈 2%, 止损 1%

            Args:
                entry_price: 入场价格
                leverage: 杠杆倍数
                side: 方向 ("long" 或 "short")

            Returns:
                包含建议的止盈止损价格和百分比的字典
            """
            # 根据杠杆确定比例
            if leverage <= 5:
                tp_pct, sl_pct = 10.0, 5.0
            elif leverage <= 10:
                tp_pct, sl_pct = 5.0, 3.0
            elif leverage <= 25:
                tp_pct, sl_pct = 3.0, 2.0
            else:
                tp_pct, sl_pct = 2.0, 1.0

            # 计算价格
            if side == "long":
                take_profit = entry_price * (1 + tp_pct / 100)
                stop_loss = entry_price * (1 - sl_pct / 100)
            else:
                take_profit = entry_price * (1 - tp_pct / 100)
                stop_loss = entry_price * (1 + sl_pct / 100)

            return {
                "entry_price": round(entry_price, 2),
                "take_profit": round(take_profit, 2),
                "take_profit_pct": tp_pct,
                "stop_loss": round(stop_loss, 2),
                "stop_loss_pct": sl_pct,
                "leverage": leverage,
                "side": side,
            }

        return suggest_tp_sl

    # 工具函数（非 @tool，供其他代码直接调用）
    @staticmethod
    def calculate_risk_level(leverage: int) -> str:
        """
        根据杠杆计算风险等级

        Args:
            leverage: 杠杆倍数

        Returns:
            风险等级: "low", "medium", "high", "extreme"
        """
        if leverage <= 5:
            return "low"
        elif leverage <= 20:
            return "medium"
        elif leverage <= 50:
            return "high"
        else:
            return "extreme"

    @staticmethod
    def generate_risk_warnings(
        leverage: int,
        liquidation_distance_pct: float,
        side: str,
        rsi: float | None = None,
    ) -> list[str]:
        """
        生成风险警告列表

        Args:
            leverage: 杠杆倍数
            liquidation_distance_pct: 爆仓距离百分比
            side: 交易方向
            rsi: RSI 值 (可选)

        Returns:
            警告信息列表
        """
        warnings = []

        # 杠杆警告
        if leverage >= 100:
            warnings.append("使用最大杠杆，极易爆仓")
        elif leverage >= 50:
            warnings.append("高杠杆交易，爆仓风险极高")
        elif leverage >= 25:
            warnings.append("杠杆较高，请谨慎操作")

        # 爆仓距离警告
        warnings.append(
            f"{leverage}x 杠杆下，价格波动 {liquidation_distance_pct:.1f}% 将触发爆仓"
        )

        # RSI 警告
        if rsi is not None:
            if rsi > 70 and side == "long":
                warnings.append("RSI 超买区间做多，注意回调风险")
            elif rsi < 30 and side == "short":
                warnings.append("RSI 超卖区间做空，注意反弹风险")

        return warnings
