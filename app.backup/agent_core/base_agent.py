"""BaseAgent 抽象基类

参考 RiverBit 模式实现的 Agent 抽象基类，定义 Agent 的核心接口。
所有具体 Agent 都应继承此基类并实现抽象方法。
"""

import logging
import uuid
from abc import ABC, abstractmethod
from typing import Any, AsyncGenerator, Callable, Dict, List, Optional, Type

from .types import (
    AgentConfig,
    AgentRole,
    AgentStep,
    Handoff,
    HandoffType,
    LLMConfig,
    StreamEvent,
    StreamEventType,
    SubAgentConfig,
    TaskState,
    TaskStatus,
    ToolCall,
    ToolDefinition,
)

logger = logging.getLogger(__name__)


class BaseAgent(ABC):
    """Agent 抽象基类

    定义 Agent 的核心接口，所有具体 Agent 都应继承此类。

    核心概念：
    - System Prompt: 定义 Agent 的行为和能力
    - Tools: Agent 可使用的工具集合
    - SubAgents: Agent 可委托的子 Agent
    - Handoff: Agent 间的任务移交机制

    生命周期：
    1. 初始化 (构造函数)
    2. 配置 (通过 config)
    3. 执行 (run 或 stream)
    4. 移交 (可选，委托给子 Agent)
    5. 完成 (返回结果)

    示例用法：
        ```python
        class TradingAgent(BaseAgent):
            name = "trading_agent"
            description = "交易策略执行 Agent"

            def get_system_prompt(self, **context) -> str:
                return "你是一个专业的交易策略执行助手..."

            def get_tools(self) -> list[Callable]:
                return [self.place_order, self.cancel_order]

            async def place_order(self, symbol: str, amount: float) -> dict:
                # 执行下单逻辑
                pass

        agent = TradingAgent()
        deep_agent = agent.create(user_id="user123")
        result = await deep_agent.run("帮我买入 0.1 BTC")
        ```
    """

    # 子类必须覆盖
    name: str = "base_agent"
    description: str = "Agent 基类"

    def __init__(
        self,
        config: Optional[AgentConfig] = None,
        llm_config: Optional[LLMConfig] = None,
    ) -> None:
        """初始化 Agent

        Args:
            config: Agent 完整配置，如果为 None 则使用默认值
            llm_config: LLM 配置，覆盖 config 中的 llm_config
        """
        self.config = config or AgentConfig(
            name=self.name,
            description=self.description,
        )
        # 允许单独覆盖 LLM 配置
        if llm_config:
            self.config.llm_config = llm_config

        self._tools: List[Callable] = []
        self._tool_definitions: Dict[str, ToolDefinition] = {}
        self._subagents: Dict[str, "BaseAgent"] = {}
        self._initialized = False

        logger.debug(f"Agent 初始化: {self.name}")

    @property
    def role(self) -> AgentRole:
        """获取 Agent 角色"""
        return self.config.role

    # ========================================================================
    # 抽象方法 - 子类必须实现
    # ========================================================================

    @abstractmethod
    def get_system_prompt(self, **context: Any) -> str:
        """获取系统提示词

        子类必须实现此方法，返回定义 Agent 行为的系统提示词。
        可以根据上下文动态生成提示词。

        Args:
            **context: 上下文参数，如 user_id, conversation_id 等

        Returns:
            系统提示词字符串
        """
        raise NotImplementedError

    @abstractmethod
    def get_tools(self) -> List[Callable]:
        """获取 Agent 可用的工具列表

        子类必须实现此方法，返回 Agent 可以调用的工具函数列表。
        工具函数应有清晰的文档字符串，用于生成工具描述。

        Returns:
            工具函数列表
        """
        raise NotImplementedError

    # ========================================================================
    # 可选覆盖方法
    # ========================================================================

    def get_subagents(self) -> List[SubAgentConfig]:
        """获取子 Agent 配置列表

        默认返回空列表。覆盖此方法以定义可委托的子 Agent。

        Returns:
            子 Agent 配置列表
        """
        return []

    def get_handoff_prompt(self, subagent: SubAgentConfig) -> str:
        """获取移交给子 Agent 时的提示词

        Args:
            subagent: 目标子 Agent 配置

        Returns:
            移交提示词
        """
        return f"将任务移交给 {subagent.name}: {subagent.description}"

    async def before_run(self, task_state: TaskState) -> None:
        """执行前钩子

        在 run/stream 执行前调用，可用于初始化资源或修改任务状态。

        Args:
            task_state: 任务状态
        """
        pass

    async def after_run(self, task_state: TaskState) -> None:
        """执行后钩子

        在 run/stream 执行后调用，可用于清理资源或记录日志。

        Args:
            task_state: 任务状态
        """
        pass

    async def on_tool_call(self, tool_call: ToolCall) -> None:
        """工具调用钩子

        在工具被调用时触发，可用于日志记录或监控。

        Args:
            tool_call: 工具调用信息
        """
        logger.debug(f"[{self.name}] 工具调用: {tool_call.name}")

    async def on_handoff(self, handoff: Handoff) -> None:
        """任务移交钩子

        在任务移交时触发。

        Args:
            handoff: 移交信息
        """
        logger.info(f"[{self.name}] 任务移交: {handoff.from_agent} -> {handoff.to_agent}")

    # ========================================================================
    # 核心方法
    # ========================================================================

    def create(self, **context: Any) -> "DeepAgentWrapper":
        """创建 DeepAgent 实例

        根据当前 Agent 配置创建一个可执行的 DeepAgent 实例。

        Args:
            **context: 创建上下文，如 user_id, session_id 等

        Returns:
            DeepAgentWrapper 实例，提供 run 和 stream 方法
        """
        return DeepAgentWrapper(agent=self, context=context)

    def register_tool(self, tool: Callable) -> None:
        """注册单个工具

        Args:
            tool: 工具函数
        """
        self._tools.append(tool)
        # 从函数生成工具定义
        tool_def = self._create_tool_definition(tool)
        self._tool_definitions[tool_def.name] = tool_def

    def register_subagent(self, agent: "BaseAgent") -> None:
        """注册子 Agent

        Args:
            agent: 子 Agent 实例
        """
        self._subagents[agent.name] = agent

    def _create_tool_definition(self, tool: Callable) -> ToolDefinition:
        """从函数创建工具定义

        Args:
            tool: 工具函数

        Returns:
            工具定义
        """
        import inspect
        from typing import get_type_hints

        # 获取函数签名
        sig = inspect.signature(tool)
        hints = get_type_hints(tool) if hasattr(tool, "__annotations__") else {}

        # 提取参数
        from .types import ToolParameter

        parameters = []
        for name, param in sig.parameters.items():
            if name == "self":
                continue

            param_type = "string"  # 默认类型
            if name in hints:
                hint = hints[name]
                if hint == int:
                    param_type = "number"
                elif hint == float:
                    param_type = "number"
                elif hint == bool:
                    param_type = "boolean"
                elif hint == dict:
                    param_type = "object"
                elif hint == list:
                    param_type = "array"

            parameters.append(
                ToolParameter(
                    name=name,
                    type=param_type,
                    description=f"参数 {name}",
                    required=param.default == inspect.Parameter.empty,
                    default=None if param.default == inspect.Parameter.empty else param.default,
                )
            )

        return ToolDefinition(
            name=tool.__name__,
            description=tool.__doc__ or f"工具函数 {tool.__name__}",
            parameters=parameters,
        )

    def _initialize(self) -> None:
        """延迟初始化

        在首次使用时调用，注册工具和子 Agent。
        """
        if self._initialized:
            return

        # 注册工具
        for tool in self.get_tools():
            self.register_tool(tool)

        # 注册子 Agent
        for subagent_config in self.get_subagents():
            # 动态加载子 Agent 类（如果需要）
            # 这里简化处理，假设子 Agent 已经在其他地方定义
            logger.debug(f"[{self.name}] 注册子 Agent 配置: {subagent_config.name}")

        self._initialized = True

    def get_tool_schemas(self) -> List[Dict[str, Any]]:
        """获取工具 JSON Schema 列表（用于 LLM）

        Returns:
            工具 Schema 列表
        """
        self._initialize()

        schemas = []
        for tool_def in self._tool_definitions.values():
            schema = {
                "type": "function",
                "function": {
                    "name": tool_def.name,
                    "description": tool_def.description,
                    "parameters": {
                        "type": "object",
                        "properties": {},
                        "required": [],
                    },
                },
            }
            for param in tool_def.parameters:
                schema["function"]["parameters"]["properties"][param.name] = {
                    "type": param.type,
                    "description": param.description,
                }
                if param.enum:
                    schema["function"]["parameters"]["properties"][param.name]["enum"] = param.enum
                if param.required:
                    schema["function"]["parameters"]["required"].append(param.name)

            schemas.append(schema)

        return schemas


class DeepAgentWrapper:
    """DeepAgent 包装器

    提供 run 和 stream 方法，封装 Agent 的执行逻辑。
    """

    def __init__(self, agent: BaseAgent, context: Dict[str, Any]) -> None:
        """初始化包装器

        Args:
            agent: 被包装的 Agent
            context: 执行上下文
        """
        self.agent = agent
        self.context = context
        self._task_state: Optional[TaskState] = None

    async def run(self, input_text: str) -> str:
        """执行 Agent（非流式）

        Args:
            input_text: 用户输入

        Returns:
            Agent 输出
        """
        # 初始化任务状态
        self._task_state = TaskState(
            task_id=str(uuid.uuid4()),
            input=input_text,
            context=self.context.copy(),
            status=TaskStatus.RUNNING,
            current_agent=self.agent.name,
        )

        try:
            # 执行前钩子
            await self.agent.before_run(self._task_state)

            # 执行 Agent 逻辑
            result = await self._execute()

            # 完成任务
            self._task_state.complete(result)

            # 执行后钩子
            await self.agent.after_run(self._task_state)

            return result

        except Exception as e:
            logger.error(f"[{self.agent.name}] 执行失败: {e}")
            self._task_state.fail(str(e))
            raise

    async def stream(self, input_text: str) -> AsyncGenerator[StreamEvent, None]:
        """流式执行 Agent

        Args:
            input_text: 用户输入

        Yields:
            流事件
        """
        # 初始化任务状态
        self._task_state = TaskState(
            task_id=str(uuid.uuid4()),
            input=input_text,
            context=self.context.copy(),
            status=TaskStatus.RUNNING,
            current_agent=self.agent.name,
        )

        try:
            # 执行前钩子
            await self.agent.before_run(self._task_state)

            # 流式执行
            async for event in self._stream_execute():
                yield event

            # 执行后钩子
            await self.agent.after_run(self._task_state)

        except Exception as e:
            logger.error(f"[{self.agent.name}] 流式执行失败: {e}")
            self._task_state.fail(str(e))
            yield StreamEvent(
                type=StreamEventType.ERROR,
                data={"error": str(e)},
                agent_name=self.agent.name,
            )

    async def _execute(self) -> str:
        """执行核心逻辑（非流式）

        Returns:
            执行结果
        """
        from .llm import get_llm

        # 获取 LLM 客户端
        llm = get_llm(self.agent.config.llm_config)

        # 构建消息
        messages = [{"role": "user", "content": self._task_state.input}]

        # 获取系统提示词
        system_prompt = self.agent.get_system_prompt(**self.context)

        # 获取工具 Schema
        tools = self.agent.get_tool_schemas()

        # 调用 LLM
        response = await llm.generate_response(
            messages=messages,
            system=system_prompt,
            tools=tools if tools else None,
        )

        return response

    async def _stream_execute(self) -> AsyncGenerator[StreamEvent, None]:
        """流式执行核心逻辑

        Yields:
            流事件
        """
        from .llm import get_llm

        # 获取 LLM 客户端
        llm = get_llm(self.agent.config.llm_config)

        # 构建消息
        messages = [{"role": "user", "content": self._task_state.input}]

        # 获取系统提示词
        system_prompt = self.agent.get_system_prompt(**self.context)

        # 开始步骤
        step_id = str(uuid.uuid4())
        yield StreamEvent(
            type=StreamEventType.STEP,
            data={"step_id": step_id, "action": "thinking"},
            agent_name=self.agent.name,
            step_id=step_id,
        )

        # 流式调用 LLM
        full_response = ""
        async for chunk in llm.generate_streaming_response(
            messages=messages,
            system=system_prompt,
        ):
            full_response += chunk
            yield StreamEvent(
                type=StreamEventType.TOKEN,
                data=chunk,
                agent_name=self.agent.name,
                step_id=step_id,
            )

        # 更新任务状态
        self._task_state.complete(full_response)

        # 结束事件
        yield StreamEvent(
            type=StreamEventType.END,
            data={"output": full_response},
            agent_name=self.agent.name,
            step_id=step_id,
        )


# ============================================================================
# 导出
# ============================================================================

__all__ = [
    "BaseAgent",
    "DeepAgentWrapper",
]
