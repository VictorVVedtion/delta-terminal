"""
流程日志工具

提供结构化的日志输出，用于清晰地展示 Agent 执行流程。

特性：
- 阶段分隔符：清晰区分不同执行阶段
- 步骤编号：自动编号每个步骤
- 层级缩进：展示调用层级关系
- Token 统计：详细的 token 使用信息

Example:
    flow = FlowLogger("TradingRunner", session_id="sess-123")
    flow.start("开始处理用户请求")
    flow.step("解析用户输入")
    flow.llm_call("qwen/qwen3-max", prompt_tokens=1000, completion_tokens=200)
    flow.tool_call("get_market_price", {"symbol": "BTC-PERP"})
    flow.end("处理完成", total_tokens=1200)
"""

from dataclasses import dataclass, field
from typing import Any

from app.core.logging import logger


@dataclass
class TokenStats:
    """Token 统计"""

    prompt: int = 0
    completion: int = 0
    total: int = 0

    def add(self, prompt: int, completion: int) -> None:
        self.prompt += prompt
        self.completion += completion
        self.total += prompt + completion

    def __str__(self) -> str:
        return f"in={self.prompt}, out={self.completion}, total={self.total}"


@dataclass
class FlowLogger:
    """
    流程日志工具

    提供结构化的日志输出，支持：
    - 阶段分隔符 (═══)
    - 步骤编号
    - 层级缩进
    - Token 统计
    """

    name: str
    session_id: str = ""
    _step_count: int = field(default=0, init=False)
    _llm_count: int = field(default=0, init=False)
    _tool_count: int = field(default=0, init=False)
    _indent: int = field(default=0, init=False)
    _tokens: dict[str, TokenStats] = field(default_factory=dict, init=False)

    # 分隔符样式
    SEPARATOR_MAJOR = "═" * 60
    SEPARATOR_MINOR = "─" * 40
    SEPARATOR_DOT = "·" * 30

    def _prefix(self) -> str:
        """生成日志前缀"""
        sid = f":{self.session_id[:8]}" if self.session_id else ""
        return f"[{self.name}{sid}]"

    def _indent_str(self) -> str:
        """生成缩进字符串"""
        return "  " * self._indent

    # =========================================================================
    # 阶段控制
    # =========================================================================

    def start(self, message: str, **kwargs: Any) -> None:
        """
        开始新阶段

        Args:
            message: 阶段描述
            **kwargs: 额外信息（会在日志中显示）
        """
        self._step_count = 0
        self._llm_count = 0
        self._tool_count = 0
        self._tokens.clear()

        logger.info(f"\n{self.SEPARATOR_MAJOR}")
        logger.info(f"{self._prefix()} >>> {message}")
        if kwargs:
            for k, v in kwargs.items():
                logger.info(f"{self._prefix()}     {k}: {v}")
        logger.info(self.SEPARATOR_MINOR)

    def end(
        self,
        message: str,
        total_time: float | None = None,
        llm_time: float | None = None,
        prompt_tokens: int | None = None,
        completion_tokens: int | None = None,
        total_tokens_count: int | None = None,
        **kwargs: Any,
    ) -> None:
        """
        结束当前阶段，输出汇总信息

        Args:
            message: 结束消息
            total_time: 总耗时（秒）
            llm_time: LLM 调用耗时（秒）
            prompt_tokens: 总输入 token 数（外部传入）
            completion_tokens: 总输出 token 数（外部传入）
            total_tokens_count: 总 token 数（外部传入）
            **kwargs: 额外统计信息
        """
        logger.info(self.SEPARATOR_MINOR)
        logger.info(f"{self._prefix()} <<< {message}")

        # 时间统计
        if total_time is not None or llm_time is not None:
            time_parts = []
            if total_time is not None:
                time_parts.append(f"total={total_time:.2f}s")
            if llm_time is not None:
                time_parts.append(f"llm={llm_time:.2f}s")
            logger.info(f"{self._prefix()}  ├─ 耗时: {', '.join(time_parts)}")

        # 调用统计（只在有调用时才输出）
        if self._llm_count > 0 or self._tool_count > 0:
            logger.info(
                f"{self._prefix()}  ├─ 调用: "
                f"{self._llm_count} 次 LLM, {self._tool_count} 次工具"
            )

        # Token 统计
        # 优先使用外部传入的统计（从 get_openai_callback 获取的更准确）
        if prompt_tokens is not None or completion_tokens is not None:
            total = total_tokens_count or (
                (prompt_tokens or 0) + (completion_tokens or 0)
            )
            logger.info(
                f"{self._prefix()}  ├─ Token: "
                f"in={prompt_tokens or 0}, out={completion_tokens or 0}, total={total}"
            )
        elif self._tokens:
            # 使用内部累积的统计
            logger.info(f"{self._prefix()}  ├─ Token 统计:")
            accumulated = TokenStats()
            for model, stats in self._tokens.items():
                # 简化模型名
                short_name = model.split("/")[-1] if "/" in model else model
                logger.info(f"{self._prefix()}  │    {short_name}: {stats}")
                accumulated.add(stats.prompt, stats.completion)
            logger.info(f"{self._prefix()}  │    ────────────────────")
            logger.info(f"{self._prefix()}  │    合计: {accumulated}")

        # 额外信息
        if kwargs:
            for k, v in kwargs.items():
                logger.info(f"{self._prefix()}  └─ {k}: {v}")

        logger.info(f"{self.SEPARATOR_MAJOR}\n")

    def phase(self, name: str) -> None:
        """
        标记新的子阶段

        Args:
            name: 子阶段名称
        """
        logger.info(f"{self._prefix()} ▶ {name}")
        logger.info(f"{self._prefix()} {self.SEPARATOR_DOT}")

    # =========================================================================
    # 步骤日志
    # =========================================================================

    def step(self, message: str, **kwargs: Any) -> None:
        """
        记录步骤

        Args:
            message: 步骤描述
            **kwargs: 步骤详情
        """
        self._step_count += 1
        indent = self._indent_str()
        logger.info(f"{self._prefix()} {indent}[{self._step_count}] {message}")
        if kwargs:
            for k, v in kwargs.items():
                logger.debug(f"{self._prefix()} {indent}    {k}: {v}")

    def sub_step(self, message: str) -> None:
        """记录子步骤"""
        indent = self._indent_str()
        logger.debug(f"{self._prefix()} {indent}    └─ {message}")

    # =========================================================================
    # LLM 调用日志
    # =========================================================================

    def llm_start(self, model: str, **kwargs: Any) -> None:
        """
        LLM 调用开始

        Args:
            model: 模型名称
            **kwargs: 额外信息（如 prompt 长度等）
        """
        self._llm_count += 1
        indent = self._indent_str()
        short_model = model.split("/")[-1] if "/" in model else model
        logger.info(
            f"{self._prefix()} {indent}🤖 LLM #{self._llm_count} 开始 [{short_model}]"
        )
        if kwargs:
            for k, v in kwargs.items():
                logger.debug(f"{self._prefix()} {indent}    {k}: {v}")

    def llm_end(
        self,
        model: str,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        duration: float | None = None,
    ) -> None:
        """
        LLM 调用结束

        Args:
            model: 模型名称
            prompt_tokens: 输入 token 数
            completion_tokens: 输出 token 数
            duration: 耗时（秒）
        """
        indent = self._indent_str()
        short_model = model.split("/")[-1] if "/" in model else model

        # 更新 token 统计
        if model not in self._tokens:
            self._tokens[model] = TokenStats()
        self._tokens[model].add(prompt_tokens, completion_tokens)

        # 构建日志消息
        parts = [f"LLM #{self._llm_count} 完成 [{short_model}]"]
        if prompt_tokens or completion_tokens:
            parts.append(f"tokens: {prompt_tokens}+{completion_tokens}")
        if duration:
            parts.append(f"time: {duration:.2f}s")

        logger.info(f"{self._prefix()} {indent}✓  {' | '.join(parts)}")

    # =========================================================================
    # 工具调用日志
    # =========================================================================

    def tool_start(self, name: str, args: dict[str, Any] | None = None) -> None:
        """
        工具调用开始

        Args:
            name: 工具名称
            args: 工具参数
        """
        self._tool_count += 1
        indent = self._indent_str()
        logger.info(f"{self._prefix()} {indent}🔧 工具 #{self._tool_count}: {name}")
        if args:
            # 只显示关键参数，避免日志过长
            key_args = {
                k: v
                for k, v in args.items()
                if k in ("symbol", "type", "subagent_type")
            }
            if key_args:
                logger.debug(f"{self._prefix()} {indent}    参数: {key_args}")

    def tool_end(
        self, name: str, success: bool = True, result_preview: str = ""
    ) -> None:
        """
        工具调用结束

        Args:
            name: 工具名称
            success: 是否成功
            result_preview: 结果预览（截断显示）
        """
        indent = self._indent_str()
        status = "✓" if success else "✗"
        msg = f"{self._prefix()} {indent}   {status} {name} 完成"
        if result_preview:
            preview = (
                result_preview[:80] + "..."
                if len(result_preview) > 80
                else result_preview
            )
            msg += f": {preview}"
        logger.debug(msg)

    def tool_error(self, name: str, error: str) -> None:
        """记录工具错误"""
        indent = self._indent_str()
        logger.error(f"{self._prefix()} {indent}   ✗ {name} 错误: {error}")

    # =========================================================================
    # 层级控制
    # =========================================================================

    def indent(self) -> None:
        """增加缩进层级"""
        self._indent += 1

    def dedent(self) -> None:
        """减少缩进层级"""
        self._indent = max(0, self._indent - 1)

    # =========================================================================
    # 便捷方法
    # =========================================================================

    def info(self, message: str) -> None:
        """记录信息"""
        indent = self._indent_str()
        logger.info(f"{self._prefix()} {indent}{message}")

    def debug(self, message: str) -> None:
        """记录调试信息"""
        indent = self._indent_str()
        logger.debug(f"{self._prefix()} {indent}{message}")

    def warning(self, message: str) -> None:
        """记录警告"""
        indent = self._indent_str()
        logger.warning(f"{self._prefix()} {indent}⚠ {message}")

    def error(self, message: str, exc_info: bool = False) -> None:
        """记录错误"""
        indent = self._indent_str()
        logger.opt(exception=exc_info).error(f"{self._prefix()} {indent}❌ {message}")

    # =========================================================================
    # 指标日志
    # =========================================================================

    def log_metrics(
        self,
        total_time: float,
        llm_time: float,
        prompt_tokens: int = 0,
        completion_tokens: int = 0,
        total_tokens: int = 0,
        model_stats: dict[str, tuple[int, int]] | None = None,
    ) -> None:
        """
        记录执行指标并结束流程

        Args:
            total_time: 总耗时
            llm_time: LLM 调用耗时
            prompt_tokens: 输入 token 数
            completion_tokens: 输出 token 数
            total_tokens: 总 token 数
            model_stats: 按模型统计 {model: (prompt, completion)}
        """
        # 如果有按模型统计，合并到内部 _tokens
        if model_stats:
            for model, (prompt, completion) in model_stats.items():
                if prompt > 0 or completion > 0:
                    if model not in self._tokens:
                        self._tokens[model] = TokenStats()
                    self._tokens[model].add(prompt, completion)

        # 根据是否有按模型统计决定输出方式
        if self._tokens:
            self.end("处理完成", total_time=total_time, llm_time=llm_time)
        else:
            self.end(
                "处理完成",
                total_time=total_time,
                llm_time=llm_time,
                prompt_tokens=prompt_tokens,
                completion_tokens=completion_tokens,
                total_tokens_count=total_tokens,
            )
