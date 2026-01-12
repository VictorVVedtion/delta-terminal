"""
A2UI 卡片目录与构建器

精简为 5 种核心卡片：
- STRATEGY_TYPE: 选择策略类型
- STRATEGY_CONFIG: 一次性配置参数
- QUICK_TRADE: 快速交易确认
- EXECUTION_RESULT: 执行结果
- CLARIFICATION: 通用追问（备用）
"""

from typing import Any, Literal

# =============================================================================
# 卡片目录
# =============================================================================

CARD_CATALOG = {
    "STRATEGY_TYPE": "选择策略类型（网格/RSI/定投等）",
    "STRATEGY_CONFIG": "策略配置（仓位、杠杆、K线级别、扫描周期）",
    "QUICK_TRADE": "快速交易确认（做多/做空）",
    "EXECUTION_RESULT": "执行结果展示",
    "CLARIFICATION": "通用追问（备用）",
}

CardType = Literal[
    "STRATEGY_TYPE",
    "STRATEGY_CONFIG",
    "QUICK_TRADE",
    "EXECUTION_RESULT",
    "CLARIFICATION",
]

# =============================================================================
# 多语言选项配置
# =============================================================================

# 格式: {id: {"zh": ..., "en": ...}} 或 {id: {"zh": {...}, "en": {...}}}

RISK_LEVEL_DISPLAY = {
    "low": {"zh": "低风险", "en": "Low Risk"},
    "medium": {"zh": "中等风险", "en": "Medium Risk"},
    "high": {"zh": "高风险", "en": "High Risk"},
    "extreme": {"zh": "极高风险", "en": "Extreme Risk"},
}

SIDE_DISPLAY = {
    "long": {"zh": "做多", "en": "Long"},
    "short": {"zh": "做空", "en": "Short"},
}

STRATEGY_TYPE_DISPLAY = {
    "grid": {"zh": "网格交易", "en": "Grid Trading"},
    "rsi_reversal": {"zh": "RSI反转", "en": "RSI Reversal"},
    "dca": {"zh": "定投策略", "en": "DCA"},
    "trend_following": {"zh": "趋势跟踪", "en": "Trend Following"},
}

# 策略选项 (带描述)
STRATEGY_OPTIONS = {
    "trend_following": {
        "zh": {"label": "趋势跟踪", "description": "顺势开仓，趋势反转止盈", "suitable_for": "趋势行情"},
        "en": {"label": "Trend Following", "description": "Follow the trend, exit on reversal", "suitable_for": "Trending"},
    },
    "grid": {
        "zh": {"label": "网格交易", "description": "价格区间内高抛低吸", "suitable_for": "震荡行情"},
        "en": {"label": "Grid Trading", "description": "Buy low sell high in range", "suitable_for": "Ranging"},
    },
    "rsi_reversal": {
        "zh": {"label": "RSI反转", "description": "超买超卖信号交易", "suitable_for": "震荡/反转"},
        "en": {"label": "RSI Reversal", "description": "Trade on RSI signals", "suitable_for": "Reversal"},
    },
    "dca": {
        "zh": {"label": "定投策略", "description": "定期定额买入", "suitable_for": "长期投资"},
        "en": {"label": "DCA", "description": "Regular purchases", "suitable_for": "Long-term"},
    },
}

# 杠杆选项
LEVERAGE_OPTIONS = {
    "2": {"zh": {"description": "保守"}, "en": {"description": "Conservative"}},
    "3": {"zh": {"description": "稳健"}, "en": {"description": "Moderate"}},
    "5": {"zh": {"description": "标准"}, "en": {"description": "Standard"}},
    "10": {"zh": {"description": "进取"}, "en": {"description": "Aggressive"}},
    "20": {"zh": {"description": "激进"}, "en": {"description": "High Risk"}},
}

# K线级别
TIMEFRAME_OPTIONS = {
    "1m": {"zh": {"label": "1分钟"}, "en": {"label": "1 Min"}},
    "5m": {"zh": {"label": "5分钟"}, "en": {"label": "5 Min"}},
    "15m": {"zh": {"label": "15分钟"}, "en": {"label": "15 Min"}, "recommended": True},
    "1h": {"zh": {"label": "1小时"}, "en": {"label": "1 Hour"}},
    "4h": {"zh": {"label": "4小时"}, "en": {"label": "4 Hours"}},
    "1d": {"zh": {"label": "日线"}, "en": {"label": "Daily"}},
}

# 扫描周期
SCAN_INTERVAL_OPTIONS = {
    "1m": {"zh": {"label": "每分钟"}, "en": {"label": "Every Min"}},
    "5m": {"zh": {"label": "每5分钟"}, "en": {"label": "Every 5 Min"}, "recommended": True},
    "15m": {"zh": {"label": "每15分钟"}, "en": {"label": "Every 15 Min"}},
    "1h": {"zh": {"label": "每小时"}, "en": {"label": "Hourly"}},
}

# 仓位选项 (不需要多语言)
SIZE_OPTIONS = [
    {"id": "500", "value": 500, "label": "$500"},
    {"id": "1000", "value": 1000, "label": "$1,000"},
    {"id": "2000", "value": 2000, "label": "$2,000"},
    {"id": "3000", "value": 3000, "label": "$3,000"},
    {"id": "5000", "value": 5000, "label": "$5,000"},
]


# =============================================================================
# CardBuilder
# =============================================================================


class CardBuilder:
    """A2UI 卡片构建器"""

    def __init__(self, language: str = "zh"):
        self.language = language

    def build(self, card_type: str, data: dict[str, Any]) -> dict[str, Any]:
        """根据类型构建卡片"""
        card_type = card_type.upper()
        builder = getattr(self, f"_build_{card_type.lower()}", None)
        if builder:
            return builder(data)
        raise ValueError(f"Unknown card type: {card_type}")

    # =========================================================================
    # 多语言辅助
    # =========================================================================

    def _t(self, key: str) -> str:
        """获取多语言文本"""
        translations = {
            "select_strategy": {"zh": "请选择策略类型", "en": "Select strategy type"},
            "confirm": {"zh": "确认", "en": "Confirm"},
            "cancel": {"zh": "取消", "en": "Cancel"},
            "strategy_config": {"zh": "策略配置", "en": "Strategy Configuration"},
            "position_size": {"zh": "仓位大小", "en": "Position Size"},
            "leverage": {"zh": "杠杆倍数", "en": "Leverage"},
            "timeframe": {"zh": "K线级别", "en": "Timeframe"},
            "scan_interval": {"zh": "扫描周期", "en": "Scan Interval"},
            "confirm_config": {"zh": "确认配置", "en": "Confirm"},
            "confirm_trade": {"zh": "确认交易", "en": "Confirm Trade"},
            "view_details": {"zh": "查看详情", "en": "View Details"},
            "close": {"zh": "返回", "en": "Close"},
        }
        return translations.get(key, {}).get(self.language, key)

    def _get_display(self, mapping: dict, key: str, fallback: str = "") -> str:
        """从显示映射获取文本"""
        item = mapping.get(key, {})
        return item.get(self.language, item.get("en", fallback or key))

    def _build_options_from_config(
        self,
        config: dict[str, dict],
        recommended_value: Any = None,
        value_type: type = str,
    ) -> list[dict[str, Any]]:
        """从配置构建选项列表"""
        options = []
        for opt_id, opt_config in config.items():
            lang_data = opt_config.get(self.language, opt_config.get("en", {}))
            option: dict[str, Any] = {"id": opt_id}

            # 添加 value（如果需要数值）
            if value_type == int:
                option["value"] = int(opt_id)
                option["label"] = f"{opt_id}x"
            else:
                option["label"] = lang_data.get("label", opt_id)

            # 添加描述等额外字段
            for field in ("description", "suitable_for"):
                if field in lang_data:
                    option[field] = lang_data[field]

            # 标记推荐
            if opt_config.get("recommended") or (recommended_value is not None and option.get("value", opt_id) == recommended_value):
                option["recommended"] = True

            options.append(option)

        return options

    # =========================================================================
    # 1. STRATEGY_TYPE - 选择策略类型
    # =========================================================================

    def _build_strategy_type(self, data: dict[str, Any]) -> dict[str, Any]:
        """选择策略类型"""
        options = data.get("options") or self._build_options_from_config(STRATEGY_OPTIONS)

        return {
            "scenario": "STRATEGY_TYPE",
            "data": {
                "question": data.get("question", self._t("select_strategy")),
                "options": options,
                "collected_params": data.get("collected_params", {}),
            },
            "actions": {
                "confirm": {"actionId": "confirm_selection", "label": self._t("confirm")},
                "cancel": {"actionId": "cancel", "label": self._t("cancel")},
            },
        }

    # =========================================================================
    # 2. STRATEGY_CONFIG - 一次性配置参数
    # =========================================================================

    def _build_strategy_config(self, data: dict[str, Any]) -> dict[str, Any]:
        """策略配置（仓位、杠杆、K线、扫描周期）"""
        market = data.get("market", {})
        price = market.get("price", 0)
        suggestion = data.get("suggestion", {})

        # 默认值
        defaults = {
            "size": suggestion.get("position_size", 1000),
            "leverage": suggestion.get("leverage", 5),
            "timeframe": data.get("default_timeframe", "15m"),
            "scan_interval": data.get("default_scan_interval", "5m"),
        }

        # 配置选项
        size_options = data.get("size_options") or self._build_size_options(defaults["size"])
        leverage_options = data.get("leverage_options") or self._build_options_from_config(
            LEVERAGE_OPTIONS, defaults["leverage"], int
        )
        timeframe_options = data.get("timeframe_options") or self._build_options_from_config(TIMEFRAME_OPTIONS)
        scan_interval_options = data.get("scan_interval_options") or self._build_options_from_config(SCAN_INTERVAL_OPTIONS)

        return {
            "scenario": "STRATEGY_CONFIG",
            "data": {
                "title": self._t("strategy_config"),
                "symbol": data.get("symbol", ""),
                "strategy_type": data.get("strategy_type", ""),
                "strategy_type_display": self._get_display(STRATEGY_TYPE_DISPLAY, data.get("strategy_type", "")),
                "market": {
                    "price": price,
                    "price_display": f"${price:,.2f}" if price else "",
                    "change_24h": market.get("change_24h", 0),
                },
                "config_fields": [
                    {
                        "key": "size",
                        "label": self._t("position_size"),
                        "type": "select_or_input",
                        "options": size_options,
                        "default": defaults["size"],
                        "allow_custom": True,
                        "unit": "USD",
                    },
                    {
                        "key": "leverage",
                        "label": self._t("leverage"),
                        "type": "select",
                        "options": leverage_options,
                        "default": defaults["leverage"],
                    },
                    {
                        "key": "timeframe",
                        "label": self._t("timeframe"),
                        "type": "select",
                        "options": timeframe_options,
                        "default": defaults["timeframe"],
                    },
                    {
                        "key": "scan_interval",
                        "label": self._t("scan_interval"),
                        "type": "select",
                        "options": scan_interval_options,
                        "default": defaults["scan_interval"],
                    },
                ],
                "risk_preview": {
                    "liquidation_price": suggestion.get("liquidation_price"),
                    "liquidation_display": f"${suggestion.get('liquidation_price', 0):,.2f}"
                    if suggestion.get("liquidation_price") else "",
                    "risk_level": suggestion.get("risk_level", "medium"),
                    "risk_display": self._get_display(RISK_LEVEL_DISPLAY, suggestion.get("risk_level", "medium")),
                    "risk_warning": suggestion.get("risk_warning", ""),
                },
                "collected_params": data.get("collected_params", {}),
            },
            "actions": {
                "confirm": {"actionId": "confirm_config", "label": self._t("confirm_config")},
                "cancel": {"actionId": "cancel", "label": self._t("cancel")},
            },
        }

    def _build_size_options(self, recommended: int = 1000) -> list[dict[str, Any]]:
        """构建仓位选项（标记推荐）"""
        options = [dict(opt) for opt in SIZE_OPTIONS]  # 复制避免修改原始
        for opt in options:
            if opt["value"] == recommended:
                opt["recommended"] = True
                break
        return options

    # =========================================================================
    # 3. QUICK_TRADE - 快速交易确认
    # =========================================================================

    def _build_quick_trade(self, data: dict[str, Any]) -> dict[str, Any]:
        """快速交易确认"""
        market = data.get("market", {})
        params = data.get("params", {})
        risk = data.get("risk", {})

        price = market.get("price", 0)
        change_24h = market.get("change_24h", 0)
        liquidation_price = risk.get("liquidation_price", 0)
        risk_level = risk.get("risk_level", "medium")

        return {
            "scenario": "QUICK_TRADE",
            "data": {
                "market": {
                    "symbol": market.get("symbol", ""),
                    "price": price,
                    "price_display": f"${price:,.2f}" if price else "",
                    "change_24h": change_24h,
                    "change_display": f"24h: {change_24h:+.2f}%",
                },
                "params": {
                    "side": params.get("side", "long"),
                    "side_display": self._get_display(SIDE_DISPLAY, params.get("side", "long")),
                    "size": params.get("size", 0),
                    "size_display": f"${params.get('size', 0):,.0f}",
                    "leverage": params.get("leverage", 5),
                    "leverage_display": f"{params.get('leverage', 5)}x",
                },
                "risk": {
                    "liquidation_price": liquidation_price,
                    "liquidation_display": f"${liquidation_price:,.2f}" if liquidation_price else "",
                    "risk_level": risk_level,
                    "risk_display": self._get_display(RISK_LEVEL_DISPLAY, risk_level),
                },
            },
            "actions": {
                "confirm": {"actionId": "confirm", "label": self._t("confirm_trade")},
                "cancel": {"actionId": "cancel", "label": self._t("cancel")},
            },
        }

    # =========================================================================
    # 4. EXECUTION_RESULT - 执行结果（含策略 Prompt）
    # =========================================================================

    def _build_execution_result(self, data: dict[str, Any]) -> dict[str, Any]:
        """执行结果展示"""
        result_type = data.get("result_type", "")

        # 生成策略 Prompt
        strategy_prompt = data.get("strategy_prompt")
        if result_type == "strategy_created" and not strategy_prompt:
            strategy_prompt = self._generate_strategy_prompt(data)

        return {
            "scenario": "EXECUTION_RESULT",
            "data": {
                "success": data.get("success", True),
                "result_type": result_type,
                "title": data.get("title", ""),
                "result_id": data.get("result_id", ""),
                "details": data.get("details", {}),
                "summary": data.get("summary", ""),
                "strategy_prompt": strategy_prompt,
            },
            "actions": {
                "detail": {"actionId": "view_detail", "label": self._t("view_details")},
                "close": {"actionId": "close", "label": self._t("close")},
            },
        }

    def _generate_strategy_prompt(self, data: dict[str, Any]) -> str | None:
        """根据参数生成策略 Prompt"""
        collected = data.get("collected_params", {})
        details = data.get("details", {})
        params = {**details, **collected}

        for key in ["strategy_type", "symbol", "size", "leverage", "timeframe", "scan_interval"]:
            if key in data and key not in params:
                params[key] = data[key]

        strategy_type = params.get("strategy_type")
        if not strategy_type:
            return None

        try:
            from app.agents.market.strategy_prompts import generate_strategy_prompt
            return generate_strategy_prompt(strategy_type, params)
        except Exception as e:
            from app.core.logging import logger
            logger.error(f"生成策略 Prompt 失败: {e}")
            return None

    # =========================================================================
    # 5. CLARIFICATION - 通用追问（备用）
    # =========================================================================

    def _build_clarification(self, data: dict[str, Any]) -> dict[str, Any]:
        """通用追问"""
        options = self._normalize_options(data.get("options", []))

        return {
            "scenario": "CLARIFICATION",
            "data": {
                "question": data.get("question", ""),
                "category": data.get("category", ""),
                "options": options,
                "allow_custom_input": data.get("allow_custom_input", False),
                "collected_params": data.get("collected_params", {}),
            },
            "actions": {
                "confirm": {"actionId": "confirm_selection", "label": self._t("confirm")},
                "cancel": {"actionId": "cancel", "label": self._t("cancel")},
            },
        }

    def _normalize_options(self, options: list) -> list[dict[str, Any]]:
        """标准化选项"""
        normalized = []
        for opt in options:
            if isinstance(opt, str):
                normalized.append({"id": opt, "label": opt})
            elif isinstance(opt, dict):
                normalized.append(opt)
        return normalized
