"""
Trading Agent 请求 Schema

定义交易 Agent API 的请求参数结构
"""

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field


class AgentModel(str, Enum):
    """可选模型（OpenRouter 格式）"""

    DEEPSEEK = "deepseek"  # deepseek/deepseek-v3.2
    QWEN = "qwen"  # qwen/qwen3-max
    CLAUDE = "claude"  # anthropic/claude-opus-4.5
    GEMINI = "gemini"  # google/gemini-3-flash-preview
    GROK = "grok"  # x-ai/grok-4.1-fast


class AgentMode(str, Enum):
    """Agent 模式"""

    STRATEGY = "strategy"  # 交易策略分析 - 返回 A2UI JSON
    CHAT = "chat"  # 纯对话市场分析


class ActionPayload(BaseModel):
    """Action 输入的 payload"""

    category: str | None = Field(default=None, description="参数类别")
    value: str | None = Field(default=None, description="选择的值")
    collected_params: dict[str, Any] | None = Field(
        default=None, description="已收集的参数"
    )
    param: str | None = Field(default=None, description="要修改的参数名")
    alert_id: str | None = Field(default=None, description="告警 ID")
    result_id: str | None = Field(default=None, description="结果 ID")
    action_type: str | None = Field(default=None, description="风险处理类型")


class ActionInput(BaseModel):
    """A2UI Action 输入格式"""

    action: str = Field(..., description="Action 类型")
    payload: ActionPayload | None = Field(default=None, description="Action 数据")


class ChatRequest(BaseModel):
    """
    对话请求

    Attributes:
        session_id: 会话 ID，不传则自动生成
        input: 用户输入，可以是文本字符串或 Action 对象
        wallet_address: 用户钱包地址
        model: 使用的模型 (deepseek/claude)
        mode: Agent 模式 (strategy/chat)

    Input 支持两种格式:
    1. 文本输入: "帮我做多 BTC"
    2. Action 输入: {"action": "confirm_selection", "payload": {...}}
    """

    session_id: str | None = Field(
        default=None,
        description="会话 ID，不传则自动生成",
    )
    input: str | ActionInput = Field(
        ...,
        description="用户输入：文本字符串或 Action 对象",
    )
    wallet_address: str | None = Field(
        default=None,
        description="用户钱包地址",
    )
    model: AgentModel = Field(
        default=AgentModel.QWEN,
        description="使用的模型: qwen (Qwen3 Max), deepseek (DeepSeek V3), claude (Claude Sonnet) 等",
    )
    mode: AgentMode = Field(
        default=AgentMode.STRATEGY,
        description="Agent 模式: strategy (交易策略分析，返回 A2UI) 或 chat (纯对话市场分析)",
    )
