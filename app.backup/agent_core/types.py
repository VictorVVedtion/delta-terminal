"""Agent Core 类型定义

定义 Agent 核心模块的所有类型，包括配置、状态和事件。
"""

from datetime import datetime
from enum import Enum
from typing import Any, Callable, Dict, List, Optional, Union

from pydantic import BaseModel, Field


# ============================================================================
# 枚举类型
# ============================================================================


class TaskStatus(str, Enum):
    """任务状态"""

    PENDING = "pending"  # 待处理
    RUNNING = "running"  # 运行中
    COMPLETED = "completed"  # 已完成
    FAILED = "failed"  # 失败
    CANCELLED = "cancelled"  # 已取消


class StreamEventType(str, Enum):
    """流事件类型"""

    TOKEN = "token"  # 文本 token 流
    STEP = "step"  # 执行步骤
    CARD = "card"  # UI 卡片数据
    TOOL_CALL = "tool_call"  # 工具调用
    TOOL_RESULT = "tool_result"  # 工具执行结果
    THOUGHT = "thought"  # 思考过程
    END = "end"  # 流结束
    ERROR = "error"  # 错误事件


class AgentRole(str, Enum):
    """Agent 角色类型"""

    ORCHESTRATOR = "orchestrator"  # 编排者
    SPECIALIST = "specialist"  # 专家
    EXECUTOR = "executor"  # 执行者


class HandoffType(str, Enum):
    """任务移交类型"""

    DELEGATE = "delegate"  # 委托子 Agent
    RETURN = "return"  # 返回父 Agent
    ESCALATE = "escalate"  # 升级处理


# ============================================================================
# 配置类型
# ============================================================================


class LLMConfig(BaseModel):
    """LLM 配置"""

    model: str = Field(
        default="deepseek/deepseek-chat-v3-0324",
        description="LLM 模型标识 (OpenRouter 格式)",
    )
    temperature: float = Field(
        default=0.7,
        ge=0.0,
        le=2.0,
        description="温度参数",
    )
    max_tokens: int = Field(
        default=4096,
        gt=0,
        description="最大生成 token 数",
    )
    top_p: Optional[float] = Field(
        default=None,
        ge=0.0,
        le=1.0,
        description="核采样参数",
    )
    timeout: float = Field(
        default=120.0,
        gt=0,
        description="请求超时秒数",
    )


class SubAgentConfig(BaseModel):
    """子 Agent 配置"""

    name: str = Field(description="子 Agent 名称")
    description: str = Field(description="子 Agent 功能描述，用于路由决策")
    agent_class: str = Field(description="Agent 类名 (用于动态加载)")
    trigger_keywords: List[str] = Field(
        default_factory=list,
        description="触发关键词列表",
    )
    priority: int = Field(
        default=0,
        ge=0,
        description="优先级 (数值越大优先级越高)",
    )
    llm_config: Optional[LLMConfig] = Field(
        default=None,
        description="子 Agent 专用 LLM 配置 (覆盖默认)",
    )
    max_iterations: int = Field(
        default=10,
        gt=0,
        description="最大执行迭代次数",
    )


class AgentConfig(BaseModel):
    """Agent 配置"""

    name: str = Field(description="Agent 名称")
    description: str = Field(description="Agent 功能描述")
    role: AgentRole = Field(
        default=AgentRole.SPECIALIST,
        description="Agent 角色",
    )
    llm_config: LLMConfig = Field(
        default_factory=LLMConfig,
        description="LLM 配置",
    )
    subagents: List[SubAgentConfig] = Field(
        default_factory=list,
        description="子 Agent 列表",
    )
    tools: List[str] = Field(
        default_factory=list,
        description="可用工具列表 (工具名称)",
    )
    max_iterations: int = Field(
        default=25,
        gt=0,
        description="最大执行迭代次数",
    )
    enable_streaming: bool = Field(
        default=True,
        description="是否启用流式输出",
    )
    system_prompt_template: Optional[str] = Field(
        default=None,
        description="系统提示词模板",
    )


# ============================================================================
# 状态类型
# ============================================================================


class ToolCall(BaseModel):
    """工具调用记录"""

    id: str = Field(description="调用 ID")
    name: str = Field(description="工具名称")
    arguments: Dict[str, Any] = Field(
        default_factory=dict,
        description="调用参数",
    )
    result: Optional[Any] = Field(
        default=None,
        description="执行结果",
    )
    error: Optional[str] = Field(
        default=None,
        description="错误信息",
    )
    started_at: datetime = Field(
        default_factory=datetime.now,
        description="开始时间",
    )
    completed_at: Optional[datetime] = Field(
        default=None,
        description="完成时间",
    )


class AgentStep(BaseModel):
    """Agent 执行步骤"""

    step_id: str = Field(description="步骤 ID")
    agent_name: str = Field(description="执行 Agent 名称")
    action: str = Field(description="动作描述")
    thought: Optional[str] = Field(
        default=None,
        description="思考过程",
    )
    tool_calls: List[ToolCall] = Field(
        default_factory=list,
        description="工具调用列表",
    )
    output: Optional[str] = Field(
        default=None,
        description="步骤输出",
    )
    started_at: datetime = Field(
        default_factory=datetime.now,
        description="开始时间",
    )
    completed_at: Optional[datetime] = Field(
        default=None,
        description="完成时间",
    )


class TaskState(BaseModel):
    """任务状态"""

    task_id: str = Field(description="任务 ID")
    status: TaskStatus = Field(
        default=TaskStatus.PENDING,
        description="任务状态",
    )
    input: str = Field(description="用户输入")
    context: Dict[str, Any] = Field(
        default_factory=dict,
        description="任务上下文",
    )
    steps: List[AgentStep] = Field(
        default_factory=list,
        description="执行步骤列表",
    )
    current_agent: Optional[str] = Field(
        default=None,
        description="当前执行 Agent",
    )
    output: Optional[str] = Field(
        default=None,
        description="最终输出",
    )
    error: Optional[str] = Field(
        default=None,
        description="错误信息",
    )
    metadata: Dict[str, Any] = Field(
        default_factory=dict,
        description="元数据",
    )
    created_at: datetime = Field(
        default_factory=datetime.now,
        description="创建时间",
    )
    updated_at: datetime = Field(
        default_factory=datetime.now,
        description="更新时间",
    )

    def add_step(self, step: AgentStep) -> None:
        """添加执行步骤"""
        self.steps.append(step)
        self.updated_at = datetime.now()

    def complete(self, output: str) -> None:
        """完成任务"""
        self.status = TaskStatus.COMPLETED
        self.output = output
        self.updated_at = datetime.now()

    def fail(self, error: str) -> None:
        """任务失败"""
        self.status = TaskStatus.FAILED
        self.error = error
        self.updated_at = datetime.now()


# ============================================================================
# 事件类型
# ============================================================================


class StreamEvent(BaseModel):
    """流事件"""

    type: StreamEventType = Field(description="事件类型")
    data: Union[str, Dict[str, Any]] = Field(description="事件数据")
    agent_name: Optional[str] = Field(
        default=None,
        description="产生事件的 Agent 名称",
    )
    step_id: Optional[str] = Field(
        default=None,
        description="关联的步骤 ID",
    )
    timestamp: datetime = Field(
        default_factory=datetime.now,
        description="事件时间戳",
    )

    def to_sse(self) -> str:
        """转换为 SSE 格式"""
        import json

        event_data = {
            "type": self.type.value,
            "data": self.data,
            "agent": self.agent_name,
            "step_id": self.step_id,
            "timestamp": self.timestamp.isoformat(),
        }
        return f"data: {json.dumps(event_data, ensure_ascii=False)}\n\n"


class Handoff(BaseModel):
    """Agent 任务移交"""

    type: HandoffType = Field(description="移交类型")
    from_agent: str = Field(description="来源 Agent")
    to_agent: str = Field(description="目标 Agent")
    reason: str = Field(description="移交原因")
    context: Dict[str, Any] = Field(
        default_factory=dict,
        description="移交上下文",
    )
    timestamp: datetime = Field(
        default_factory=datetime.now,
        description="移交时间",
    )


# ============================================================================
# 工具定义类型
# ============================================================================


class ToolParameter(BaseModel):
    """工具参数定义"""

    name: str = Field(description="参数名称")
    type: str = Field(description="参数类型 (string, number, boolean, object, array)")
    description: str = Field(description="参数描述")
    required: bool = Field(default=False, description="是否必需")
    default: Optional[Any] = Field(default=None, description="默认值")
    enum: Optional[List[Any]] = Field(default=None, description="可选值列表")


class ToolDefinition(BaseModel):
    """工具定义"""

    name: str = Field(description="工具名称")
    description: str = Field(description="工具功能描述")
    parameters: List[ToolParameter] = Field(
        default_factory=list,
        description="参数列表",
    )
    category: Optional[str] = Field(
        default=None,
        description="工具分类",
    )


# ============================================================================
# 导出
# ============================================================================

__all__ = [
    # 枚举
    "TaskStatus",
    "StreamEventType",
    "AgentRole",
    "HandoffType",
    # 配置
    "LLMConfig",
    "SubAgentConfig",
    "AgentConfig",
    # 状态
    "ToolCall",
    "AgentStep",
    "TaskState",
    # 事件
    "StreamEvent",
    "Handoff",
    # 工具定义
    "ToolParameter",
    "ToolDefinition",
]
