"""Agent Core 核心模块

Delta Terminal 的 Agent 基础架构，提供：
- BaseAgent: Agent 抽象基类
- 类型定义: 配置、状态、事件
- LLM 客户端: OpenRouter 多模型支持
- 流式事件: SSE 实时推送

使用示例：
    ```python
    from app.agent_core import BaseAgent, LLMConfig, StreamEvent

    class TradingAgent(BaseAgent):
        name = "trading_agent"
        description = "交易策略执行 Agent"

        def get_system_prompt(self, **context) -> str:
            return "你是一个专业的交易策略执行助手..."

        def get_tools(self) -> list:
            return [self.place_order, self.cancel_order]

    # 创建并执行
    agent = TradingAgent()
    deep_agent = agent.create(user_id="user123")
    result = await deep_agent.run("帮我买入 0.1 BTC")

    # 流式执行
    async for event in deep_agent.stream("分析 BTC 走势"):
        if event.type == StreamEventType.TOKEN:
            print(event.data, end="")
    ```
"""

# 类型定义
from .types import (
    # 枚举
    TaskStatus,
    StreamEventType,
    AgentRole,
    HandoffType,
    # 配置
    LLMConfig,
    SubAgentConfig,
    AgentConfig,
    # 状态
    ToolCall,
    AgentStep,
    TaskState,
    # 事件
    StreamEvent,
    Handoff,
    # 工具定义
    ToolParameter,
    ToolDefinition,
)

# Agent 基类
from .base_agent import (
    BaseAgent,
    DeepAgentWrapper,
)

# LLM 客户端
from .llm import (
    LLMClient,
    LLMError,
    LLMRateLimitError,
    LLMAPIError,
    get_llm,
    get_subagent_llm,
)

# 流式事件
from .streaming import (
    create_token_event,
    create_step_event,
    create_card_event,
    create_tool_call_event,
    create_tool_result_event,
    create_thought_event,
    create_end_event,
    create_error_event,
    serialize_event,
    serialize_event_sse,
    parse_event,
)

__version__ = "0.1.0"

__all__ = [
    # 版本
    "__version__",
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
    # Agent
    "BaseAgent",
    "DeepAgentWrapper",
    # LLM
    "LLMClient",
    "LLMError",
    "LLMRateLimitError",
    "LLMAPIError",
    "get_llm",
    "get_subagent_llm",
    # 流式事件工厂
    "create_token_event",
    "create_step_event",
    "create_card_event",
    "create_tool_call_event",
    "create_tool_result_event",
    "create_thought_event",
    "create_end_event",
    "create_error_event",
    "serialize_event",
    "serialize_event_sse",
    "parse_event",
]
