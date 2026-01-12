"""
意图识别子 Agent

从 ai-engine/nlp-processor/src/services/intent_service.py 迁移的意图识别逻辑。
作为 TradingAgent 的子 Agent，负责快速识别用户意图。

支持的意图类型：
- paper_trading: 模拟交易（做多/做空）
- create_strategy: 创建交易策略
- analyze_market: 市场分析
- query_position: 查询持仓
- query_strategy: 查询策略
- modify_strategy: 修改策略
- cancel_order: 取消订单
- general_chat: 一般对话

特性：
- 本体论预分类：快速识别确认/拒绝等简单回复
- 关键词匹配：根据触发词快速路由
- 缓存支持：减少重复 LLM 调用
"""

import logging
import re
from dataclasses import dataclass, field
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)


# =============================================================================
# 意图类型定义
# =============================================================================


class IntentType(str, Enum):
    """意图类型枚举"""

    # 交易相关
    PAPER_TRADING = "paper_trading"  # 模拟交易
    CREATE_STRATEGY = "create_strategy"  # 创建策略
    MODIFY_STRATEGY = "modify_strategy"  # 修改策略
    QUERY_STRATEGY = "query_strategy"  # 查询策略
    DELETE_STRATEGY = "delete_strategy"  # 删除策略

    # 市场分析
    ANALYZE_MARKET = "analyze_market"  # 市场分析
    BACKTEST = "backtest"  # 回测

    # 查询
    QUERY_POSITION = "query_position"  # 查询持仓
    QUERY_ORDER = "query_order"  # 查询订单
    QUERY_BALANCE = "query_balance"  # 查询余额

    # 订单操作
    CANCEL_ORDER = "cancel_order"  # 取消订单
    CLOSE_POSITION = "close_position"  # 平仓

    # 其他
    GENERAL_CHAT = "general_chat"  # 一般对话
    UNKNOWN = "unknown"  # 未知意图


class ResponseCategory(str, Enum):
    """响应分类（本体论预分类）"""

    CONFIRMATION = "confirmation"  # 确认
    REJECTION = "rejection"  # 拒绝
    QUESTION = "question"  # 提问
    SELECTION = "selection"  # 选择
    MODIFICATION = "modification"  # 修改
    NEUTRAL = "neutral"  # 中性


# =============================================================================
# 数据模型
# =============================================================================


@dataclass
class IntentResult:
    """意图识别结果"""

    intent: IntentType
    confidence: float
    entities: Dict[str, Any] = field(default_factory=dict)
    reasoning: str = ""
    is_confirmation: bool = False
    inherited_from: Optional[str] = None
    response_category: Optional[ResponseCategory] = None


# =============================================================================
# 关键词定义
# =============================================================================

# 意图触发关键词
INTENT_KEYWORDS: Dict[IntentType, List[str]] = {
    IntentType.PAPER_TRADING: [
        "做多", "做空", "开多", "开空", "买入", "卖出",
        "多单", "空单", "开仓", "下单",
        "long", "short", "buy", "sell", "open",
    ],
    IntentType.CREATE_STRATEGY: [
        "创建策略", "新建策略", "制定策略", "设计策略",
        "帮我创建", "帮我设计", "做一个策略",
        "create strategy", "new strategy", "make strategy",
    ],
    IntentType.ANALYZE_MARKET: [
        "分析", "行情", "走势", "趋势", "市场",
        "看看", "怎么样", "什么情况",
        "analyze", "analysis", "market", "trend",
    ],
    IntentType.QUERY_POSITION: [
        "持仓", "仓位", "我的仓位", "查看持仓",
        "position", "my position",
    ],
    IntentType.QUERY_BALANCE: [
        "余额", "账户", "资金", "可用",
        "balance", "account", "available",
    ],
    IntentType.QUERY_STRATEGY: [
        "我的策略", "查看策略", "策略列表",
        "my strategy", "list strategy",
    ],
    IntentType.CLOSE_POSITION: [
        "平仓", "关闭仓位", "止盈", "止损", "平掉",
        "close position", "close", "take profit", "stop loss",
    ],
    IntentType.CANCEL_ORDER: [
        "取消订单", "撤单", "取消",
        "cancel order", "cancel",
    ],
}

# 确认性回复关键词
CONFIRMATION_KEYWORDS: List[str] = [
    "好的", "可以", "确认", "确定", "行", "没问题",
    "对", "是的", "嗯", "ok", "OK", "yes", "sure",
    "好", "可", "确", "是",
]

# 拒绝性回复关键词
REJECTION_KEYWORDS: List[str] = [
    "不", "不要", "不行", "取消", "算了", "不用了",
    "no", "nope", "cancel", "never mind",
]

# 技术指标关键词（用于判断用户是否已有具体策略逻辑）
TECHNICAL_INDICATOR_KEYWORDS: List[str] = [
    "RSI", "MACD", "KDJ", "BOLL", "布林", "EMA", "SMA", "MA",
    "均线", "移动平均", "金叉", "死叉", "背离",
    "超卖", "超买", "低于", "高于", "突破", "跌破",
]

# 币种关键词
COIN_KEYWORDS: List[str] = [
    "BTC", "ETH", "SOL", "DOGE", "BNB", "XRP", "ADA", "AVAX", "LINK",
    "比特币", "以太坊", "狗狗币",
]


# =============================================================================
# IntentSubAgent
# =============================================================================


class IntentSubAgent:
    """
    意图识别子 Agent

    使用规则引擎 + 本体论预分类进行快速意图识别，
    复杂情况下回退到 LLM 识别。

    Example:
        agent = IntentSubAgent()
        result = await agent.recognize(
            text="帮我做多 BTC 1000u 10倍",
            context={"previous_intent": "paper_trading"}
        )
        print(result.intent)  # IntentType.PAPER_TRADING
        print(result.entities)  # {"coin": "BTC", "size": 1000, "leverage": 10}
    """

    def __init__(self, use_cache: bool = True) -> None:
        """
        初始化意图识别子 Agent

        Args:
            use_cache: 是否启用缓存
        """
        self._use_cache = use_cache
        self._cache: Dict[str, IntentResult] = {}

    async def recognize(
        self,
        text: str,
        context: Optional[Dict[str, Any]] = None,
    ) -> IntentResult:
        """
        识别用户意图

        流程：
        1. 检查缓存
        2. 本体论预分类（确认/拒绝等简单回复）
        3. 关键词匹配
        4. 实体提取
        5. 返回结果

        Args:
            text: 用户输入文本
            context: 上下文信息，包含 previous_intent 等

        Returns:
            IntentResult 包含意图和实体
        """
        context = context or {}
        text = text.strip()

        # 1. 检查缓存
        cache_key = f"{text}:{context.get('previous_intent', '')}"
        if self._use_cache and cache_key in self._cache:
            logger.debug(f"[IntentSubAgent] 缓存命中: {cache_key}")
            return self._cache[cache_key]

        # 2. 本体论预分类
        previous_intent = context.get("previous_intent")
        if previous_intent:
            category, confidence = self._classify_response(text)
            if confidence >= 0.7:
                result = self._handle_response_category(
                    text, category, previous_intent, confidence
                )
                if result:
                    self._cache[cache_key] = result
                    return result

        # 3. 关键词匹配
        intent, keyword_confidence = self._match_keywords(text)

        # 4. 实体提取
        entities = self._extract_entities(text, intent)

        # 5. 构建结果
        result = IntentResult(
            intent=intent,
            confidence=keyword_confidence,
            entities=entities,
            reasoning=f"关键词匹配: {intent.value}",
        )

        # 缓存结果
        if self._use_cache:
            self._cache[cache_key] = result

        logger.info(
            f"[IntentSubAgent] 识别结果: intent={intent.value}, "
            f"confidence={keyword_confidence:.2f}, entities={entities}"
        )

        return result

    def _classify_response(self, text: str) -> Tuple[ResponseCategory, float]:
        """
        对用户回复进行本体论分类

        Args:
            text: 用户输入

        Returns:
            (分类, 置信度)
        """
        text_lower = text.lower()

        # 确认性回复
        for keyword in CONFIRMATION_KEYWORDS:
            if keyword in text_lower:
                return ResponseCategory.CONFIRMATION, 0.9

        # 拒绝性回复
        for keyword in REJECTION_KEYWORDS:
            if keyword in text_lower:
                return ResponseCategory.REJECTION, 0.9

        # 选择性回复（从预设选项中选择）
        if any(text_lower.startswith(prefix) for prefix in ["网格", "rsi", "趋势", "定投"]):
            return ResponseCategory.SELECTION, 0.85

        # 问号结尾视为提问
        if text.endswith("?") or text.endswith("？"):
            return ResponseCategory.QUESTION, 0.8

        return ResponseCategory.NEUTRAL, 0.5

    def _handle_response_category(
        self,
        text: str,
        category: ResponseCategory,
        previous_intent: str,
        confidence: float,
    ) -> Optional[IntentResult]:
        """
        处理本体论分类结果

        Args:
            text: 用户输入
            category: 响应分类
            previous_intent: 上一个意图
            confidence: 置信度

        Returns:
            IntentResult 或 None
        """
        if category == ResponseCategory.CONFIRMATION:
            # 确认性回复，继承上一个意图
            try:
                intent = IntentType(previous_intent)
            except ValueError:
                intent = IntentType.CREATE_STRATEGY

            return IntentResult(
                intent=intent,
                confidence=confidence,
                entities={"is_confirmation": True},
                reasoning=f"确认性回复，继承意图: {previous_intent}",
                is_confirmation=True,
                inherited_from=previous_intent,
                response_category=category,
            )

        elif category == ResponseCategory.REJECTION:
            return IntentResult(
                intent=IntentType.GENERAL_CHAT,
                confidence=confidence,
                entities={"is_rejection": True},
                reasoning="拒绝性回复",
                response_category=category,
            )

        elif category == ResponseCategory.SELECTION:
            # 选择性回复，提取选择的策略类型
            strategy_type = self._extract_strategy_type(text)
            try:
                intent = IntentType(previous_intent)
            except ValueError:
                intent = IntentType.CREATE_STRATEGY

            return IntentResult(
                intent=intent,
                confidence=confidence,
                entities={"strategy_type": strategy_type, "is_selection": True},
                reasoning=f"选择策略类型: {strategy_type}",
                is_confirmation=True,
                inherited_from=previous_intent,
                response_category=category,
            )

        return None

    def _match_keywords(self, text: str) -> Tuple[IntentType, float]:
        """
        关键词匹配识别意图

        Args:
            text: 用户输入

        Returns:
            (意图类型, 置信度)
        """
        text_upper = text.upper()
        text_lower = text.lower()

        best_intent = IntentType.GENERAL_CHAT
        best_confidence = 0.3

        for intent, keywords in INTENT_KEYWORDS.items():
            for keyword in keywords:
                if keyword.upper() in text_upper or keyword.lower() in text_lower:
                    # 关键词匹配成功
                    confidence = 0.85 if len(keyword) > 2 else 0.7
                    if confidence > best_confidence:
                        best_intent = intent
                        best_confidence = confidence

        return best_intent, best_confidence

    def _extract_entities(
        self, text: str, intent: IntentType
    ) -> Dict[str, Any]:
        """
        根据意图提取实体

        Args:
            text: 用户输入
            intent: 识别的意图

        Returns:
            实体字典
        """
        entities: Dict[str, Any] = {}

        if intent == IntentType.PAPER_TRADING:
            entities.update(self._extract_trading_entities(text))
        elif intent == IntentType.CREATE_STRATEGY:
            entities.update(self._extract_strategy_entities(text))
        elif intent == IntentType.ANALYZE_MARKET:
            entities.update(self._extract_market_entities(text))

        return entities

    def _extract_trading_entities(self, text: str) -> Dict[str, Any]:
        """提取交易相关实体"""
        entities: Dict[str, Any] = {}
        text_upper = text.upper()
        text_lower = text.lower()

        # 提取方向 (side)
        if any(kw in text for kw in ["做多", "多单", "买入", "买", "开多", "long"]):
            entities["side"] = "long"
        elif any(kw in text for kw in ["做空", "空单", "卖出", "卖", "开空", "short"]):
            entities["side"] = "short"

        # 提取币种 (coin/symbol)
        for coin in COIN_KEYWORDS:
            if coin in text_upper:
                entities["coin"] = coin
                entities["symbol"] = f"{coin}-PERP"
                break

        # 提取金额 (size/margin)
        # 格式: "1000U" 或 "1000 USDT" 或 "1000刀"
        margin_patterns = [
            r"(\d+(?:\.\d+)?)\s*[Uu](?:SDT)?",
            r"(\d+(?:\.\d+)?)\s*(?:刀|美金|美元)",
            r"用\s*(\d+(?:\.\d+)?)",
        ]
        for pattern in margin_patterns:
            match = re.search(pattern, text)
            if match:
                entities["size"] = float(match.group(1))
                break

        # 提取杠杆 (leverage)
        leverage_patterns = [
            r"(\d+)\s*[倍xX]",
            r"杠杆\s*(\d+)",
            r"(\d+)\s*倍杠杆",
        ]
        for pattern in leverage_patterns:
            match = re.search(pattern, text)
            if match:
                entities["leverage"] = int(match.group(1))
                break

        # 默认杠杆
        if "leverage" not in entities:
            entities["leverage"] = 5

        return entities

    def _extract_strategy_entities(self, text: str) -> Dict[str, Any]:
        """提取策略相关实体"""
        entities: Dict[str, Any] = {}
        text_upper = text.upper()

        # 提取币种
        for coin in COIN_KEYWORDS:
            if coin in text_upper:
                entities["symbol"] = f"{coin}-PERP"
                break
        else:
            entities["symbol"] = "BTC-PERP"

        # 提取策略类型
        strategy_type = self._extract_strategy_type(text)
        if strategy_type:
            entities["strategy_type"] = strategy_type

        # 提取时间周期
        timeframes = {
            "1分钟": "1m", "5分钟": "5m", "15分钟": "15m",
            "30分钟": "30m", "1小时": "1h", "4小时": "4h",
            "1天": "1d", "日线": "1d", "周线": "1w",
        }
        for keyword, timeframe in timeframes.items():
            if keyword in text:
                entities["timeframe"] = timeframe
                break

        return entities

    def _extract_market_entities(self, text: str) -> Dict[str, Any]:
        """提取市场分析相关实体"""
        entities: Dict[str, Any] = {}
        text_upper = text.upper()

        # 提取币种
        for coin in COIN_KEYWORDS:
            if coin in text_upper:
                entities["symbol"] = f"{coin}-PERP"
                break
        else:
            entities["symbol"] = "BTC-PERP"

        # 提取分析类型
        if "趋势" in text:
            entities["analysis_type"] = "trend"
        elif "支撑" in text or "阻力" in text:
            entities["analysis_type"] = "support_resistance"
        elif "指标" in text:
            entities["analysis_type"] = "indicators"

        return entities

    def _extract_strategy_type(self, text: str) -> Optional[str]:
        """提取策略类型"""
        text_lower = text.lower()

        strategy_types = {
            "网格": "grid",
            "grid": "grid",
            "rsi": "rsi_reversal",
            "反转": "rsi_reversal",
            "趋势": "trend_following",
            "trend": "trend_following",
            "定投": "dca",
            "dca": "dca",
            "剥头皮": "scalping",
            "scalping": "scalping",
        }

        for keyword, strategy_type in strategy_types.items():
            if keyword in text_lower:
                return strategy_type

        return None

    def has_specific_indicator(self, text: str) -> bool:
        """
        检查用户是否已经提到了具体的技术指标

        如果用户已经有具体的策略逻辑，就不需要推荐策略角度。

        Args:
            text: 用户输入

        Returns:
            是否包含具体技术指标
        """
        text_upper = text.upper()

        for keyword in TECHNICAL_INDICATOR_KEYWORDS:
            if keyword.upper() in text_upper:
                return True

        return False

    def clear_cache(self) -> None:
        """清空缓存"""
        self._cache.clear()


# =============================================================================
# 导出
# =============================================================================

__all__ = [
    "IntentSubAgent",
    "IntentType",
    "IntentResult",
    "ResponseCategory",
]
