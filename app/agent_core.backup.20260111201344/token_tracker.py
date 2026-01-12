"""
Token 统计工具

通用的 LLM Token 统计器，支持：
- 按模型分类统计
- 多种 LLM 响应格式提取
- 序列化输出

Example:
    tracker = TokenTracker()
    tracker.record("gpt-4", prompt=100, completion=50)
    tracker.record("gpt-4", prompt=200, completion=80)

    usage = tracker.get_usage()
    # TokenUsage(prompt=300, completion=130, total=430, by_model={"gpt-4": ...})
"""

from dataclasses import dataclass, field
from typing import Any


@dataclass
class ModelTokens:
    """单个模型的 Token 统计"""

    prompt: int = 0
    completion: int = 0

    @property
    def total(self) -> int:
        return self.prompt + self.completion

    def add(self, prompt: int, completion: int) -> None:
        self.prompt += prompt
        self.completion += completion

    def to_dict(self) -> dict[str, int]:
        return {
            "prompt": self.prompt,
            "completion": self.completion,
            "total": self.total,
        }


@dataclass
class TokenUsage:
    """Token 使用统计结果"""

    prompt: int = 0
    completion: int = 0
    total: int = 0
    by_model: dict[str, dict[str, int]] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        """序列化为字典（用于 API 响应或落库）"""
        return {
            "prompt_tokens": self.prompt,
            "completion_tokens": self.completion,
            "total_tokens": self.total,
            "by_model": self.by_model,
        }


class TokenTracker:
    """
    Token 统计器

    用于跟踪 Agent 执行过程中的 Token 消耗。

    Example:
        tracker = TokenTracker()

        # 手动记录
        tracker.record("deepseek-r1", prompt=100, completion=50)

        # 从 LLM 响应自动提取
        tracker.extract_from_response("deepseek-r1", llm_output)

        # 获取统计结果
        usage = tracker.get_usage()
    """

    def __init__(self) -> None:
        self._models: dict[str, ModelTokens] = {}
        self._current_model: str = "unknown"

    def set_model(self, model: str) -> None:
        """设置当前模型（用于后续 record 调用）"""
        self._current_model = model
        if model not in self._models:
            self._models[model] = ModelTokens()

    def record(
        self,
        model: str | None = None,
        prompt: int = 0,
        completion: int = 0,
    ) -> None:
        """
        记录 Token 消耗

        Args:
            model: 模型名称，None 则使用 set_model 设置的当前模型
            prompt: 输入 token 数
            completion: 输出 token 数
        """
        model_name = model or self._current_model
        if model_name not in self._models:
            self._models[model_name] = ModelTokens()
        self._models[model_name].add(prompt, completion)

    def extract_from_response(self, model: str, output: Any) -> tuple[int, int]:
        """
        从 LLM 响应中提取并记录 Token

        支持多种格式：
        - LangChain usage_metadata
        - OpenAI response_metadata
        - 直接的 usage 字典

        Args:
            model: 模型名称
            output: LLM 输出对象

        Returns:
            (prompt_tokens, completion_tokens) 提取到的 token 数
        """
        prompt, completion = self._extract_tokens(output)
        if prompt > 0 or completion > 0:
            self.record(model, prompt, completion)
        return prompt, completion

    def _extract_tokens(self, output: Any) -> tuple[int, int]:
        """从 LLM 输出提取 Token 统计"""
        prompt, completion = 0, 0

        # 方式 1: usage_metadata (LangChain 标准格式)
        if hasattr(output, "usage_metadata") and output.usage_metadata:
            usage = output.usage_metadata
            if isinstance(usage, dict):
                prompt = usage.get("input_tokens", 0) or usage.get("prompt_tokens", 0)
                completion = usage.get("output_tokens", 0) or usage.get(
                    "completion_tokens", 0
                )
            else:
                prompt = getattr(usage, "input_tokens", 0)
                completion = getattr(usage, "output_tokens", 0)

        # 方式 2: response_metadata (OpenAI 格式)
        if not prompt and hasattr(output, "response_metadata"):
            meta = output.response_metadata or {}
            usage = meta.get("token_usage") or meta.get("usage") or {}
            prompt = usage.get("prompt_tokens", 0) or usage.get("input_tokens", 0)
            completion = usage.get("completion_tokens", 0) or usage.get(
                "output_tokens", 0
            )

        return prompt, completion

    def get_usage(self) -> TokenUsage:
        """获取 Token 使用统计"""
        total_prompt = 0
        total_completion = 0
        by_model: dict[str, dict[str, int]] = {}

        for model, tokens in self._models.items():
            if tokens.prompt > 0 or tokens.completion > 0:
                total_prompt += tokens.prompt
                total_completion += tokens.completion
                by_model[model] = tokens.to_dict()

        return TokenUsage(
            prompt=total_prompt,
            completion=total_completion,
            total=total_prompt + total_completion,
            by_model=by_model,
        )

    def reset(self) -> None:
        """重置统计"""
        self._models.clear()
        self._current_model = "unknown"

    def __repr__(self) -> str:
        usage = self.get_usage()
        return f"TokenTracker(prompt={usage.prompt}, completion={usage.completion}, total={usage.total})"
