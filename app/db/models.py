"""
会话存储数据模型

定义会话相关的数据结构：
- Message: 对话消息
- SessionData: 会话元数据
- TaskState: 任务状态（策略模式）
"""

import time
from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass
class Message:
    """对话消息"""

    role: str  # "user" | "assistant" | "system"
    content: str
    timestamp: float = field(default_factory=time.time)
    metadata: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "Message":
        return cls(**data)


@dataclass
class SessionData:
    """会话元数据"""

    session_id: str
    agent_type: str
    wallet_address: str
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)
    context: dict[str, Any] = field(default_factory=dict)
    status: str = "active"  # active | completed | expired

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "SessionData":
        return cls(**data)


@dataclass
class TaskState:
    """
    任务状态

    追踪策略模式下的多轮对话状态，包括：
    - 用户意图识别
    - 参数收集进度
    - 工具调用结果
    - 语言偏好
    """

    task_id: str = ""  # chat 模式下可为空
    intent: str = ""  # create_strategy, paper_trading, analyze_market, etc.
    intent_confidence: float = 0.0  # 0.0-1.0
    is_confirmation: bool = False  # 是否是确认性回复

    # 参数收集
    collected_params: dict[str, Any] = field(default_factory=dict)
    missing_params: list[str] = field(default_factory=list)

    # 工具调用结果
    tool_results: dict[str, Any] = field(default_factory=dict)

    # 状态
    status: str = "collecting"  # collecting | ready | completed | cancelled

    # 语言偏好 (首次检测后保持一致)
    language: str = ""  # zh | en | ""(未设置)

    # 时间戳
    created_at: float = field(default_factory=time.time)
    updated_at: float = field(default_factory=time.time)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "TaskState":
        return cls(**data)

    def update_params(self, params: dict[str, Any]) -> None:
        """更新已收集的参数"""
        self.collected_params.update(params)
        self.updated_at = time.time()

    def update_tool_results(self, results: dict[str, Any]) -> None:
        """更新工具调用结果"""
        self.tool_results.update(results)
        self.updated_at = time.time()

    def set_intent(
        self,
        intent: str,
        confidence: float = 1.0,
        is_confirmation: bool = False,
    ) -> None:
        """设置意图"""
        self.intent = intent
        self.intent_confidence = confidence
        self.is_confirmation = is_confirmation
        self.updated_at = time.time()

    def is_ready(self) -> bool:
        """检查是否已收集所有必填参数"""
        return len(self.missing_params) == 0 and self.intent != ""

    def get_progress(self) -> dict[str, int]:
        """获取参数收集进度"""
        total = len(self.collected_params) + len(self.missing_params)
        current = len(self.collected_params)
        return {"current": current, "total": total}

    def to_prompt_context(self) -> str:
        """
        生成用于注入 Prompt 的上下文字符串

        格式参考 docs/INSIGHT_SYSTEM_PROMPT.py 的设计
        """
        lines = ["## 当前任务状态", ""]

        # 意图
        if self.intent:
            conf_str = f" (confidence: {self.intent_confidence:.2f})"
            lines.append(f"**意图**: {self.intent}{conf_str}")
            lines.append(f"**是否确认**: {str(self.is_confirmation).lower()}")
            lines.append("")

        # 已收集参数
        if self.collected_params:
            lines.append("### 已收集参数（不要重复询问！）")
            for key, value in self.collected_params.items():
                lines.append(f"- {key}: {value}")
            lines.append("")

        # 缺失参数
        if self.missing_params:
            lines.append("### 缺失参数（从中选择一个询问）")
            for param in self.missing_params:
                lines.append(f"- {param}")
            lines.append("")

        # 工具调用结果
        if self.tool_results:
            lines.append("### 市场数据")
            for key, value in self.tool_results.items():
                if key == "market_price":
                    lines.append(f"- 当前价格: ${value:,.2f}")
                elif key == "change_24h":
                    lines.append(f"- 24h 涨跌: {value:+.2f}%")
                elif key == "funding_rate":
                    lines.append(f"- 资金费率: {value:.4%}")
                else:
                    lines.append(f"- {key}: {value}")
            lines.append("")

        # 进度
        progress = self.get_progress()
        if progress["total"] > 0:
            lines.append("### 进度")
            lines.append(f"已收集 {progress['current']}/{progress['total']} 个必填参数")

        return "\n".join(lines)
