"""
Agent 通用类型定义
"""

from typing import Any, Optional

from langchain_core.language_models import BaseChatModel
from pydantic import BaseModel, Field


class SubAgentConfig(BaseModel):
    """子 Agent 配置"""

    name: str = Field(..., description="子 Agent 名称")
    description: str = Field(..., description="子 Agent 用途描述")
    system_prompt: str = Field(..., description="子 Agent 的 system prompt")
    tools: list[Any] = Field(
        default_factory=list,
        description="子 Agent 可用的工具 (Callable 或 LangChain Tool)",
    )

    # 独立 LLM 配置（可选，None 表示继承主 Agent）
    model: Optional[str | BaseChatModel] = Field(
        None,
        description="子 Agent 的 LLM 模型，None 表示继承主 Agent",
    )
    temperature: Optional[float] = Field(
        None,
        ge=0,
        le=2,
        description="LLM 温度参数，None 表示使用默认值",
    )

    model_config = {"arbitrary_types_allowed": True}


class AgentConfig(BaseModel):
    """Agent 配置"""

    name: str = Field(..., description="Agent 名称")
    description: str = Field(default="", description="Agent 描述")
    model: Optional[str] = Field(None, description="LLM 模型名称")
    temperature: float = Field(0, ge=0, le=2, description="LLM 温度参数")

    class Config:
        arbitrary_types_allowed = True


class AgentResponse(BaseModel):
    """Agent 响应基类"""

    message: str = Field(..., description="Agent 的文本消息")
    is_complete: bool = Field(False, description="任务是否完成")
    metadata: dict[str, Any] = Field(default_factory=dict, description="额外元数据")
