"""LLM 客户端 - OpenRouter API 集成

使用 OpenRouter 作为统一网关，支持多种 LLM 模型：
- Claude (Anthropic)
- GPT-4 (OpenAI)
- Qwen (Alibaba)
- DeepSeek
"""

import json
import logging
import os
import time
from typing import Any, AsyncGenerator, Dict, List, Optional

import httpx

from ..types import LLMConfig

logger = logging.getLogger(__name__)


# ============================================================================
# 异常类
# ============================================================================


class LLMError(Exception):
    """LLM 服务基础异常"""

    pass


class LLMRateLimitError(LLMError):
    """速率限制错误"""

    pass


class LLMAPIError(LLMError):
    """API 调用错误"""

    def __init__(self, status_code: int, message: str) -> None:
        self.status_code = status_code
        super().__init__(f"API Error ({status_code}): {message}")


# ============================================================================
# 预定义模型配置
# ============================================================================


class ModelPresets:
    """预定义模型配置"""

    # Claude 系列
    CLAUDE_SONNET = "anthropic/claude-sonnet-4"
    CLAUDE_OPUS = "anthropic/claude-opus-4"
    CLAUDE_HAIKU = "anthropic/claude-3-5-haiku"

    # GPT 系列
    GPT_4O = "openai/gpt-4o"
    GPT_4O_MINI = "openai/gpt-4o-mini"
    GPT_O1 = "openai/o1"

    # Qwen 系列
    QWEN_TURBO = "qwen/qwen-turbo"
    QWEN_PLUS = "qwen/qwen-plus"
    QWEN_MAX = "qwen/qwen-max"

    # DeepSeek 系列
    DEEPSEEK_CHAT = "deepseek/deepseek-chat-v3-0324"
    DEEPSEEK_REASONER = "deepseek/deepseek-reasoner"

    # 默认模型（高性价比）
    DEFAULT = DEEPSEEK_CHAT

    # 轻量任务模型
    LIGHTWEIGHT = GPT_4O_MINI


# ============================================================================
# LLM 客户端
# ============================================================================


class LLMClient:
    """LLM 客户端

    使用 OpenRouter API 统一调用各种 LLM 模型。

    特性：
    - 支持多模型切换
    - 自动重试机制
    - 流式响应
    - Tool Calling 支持

    示例用法：
        ```python
        client = LLMClient()

        # 普通请求
        response = await client.generate_response(
            messages=[{"role": "user", "content": "你好"}],
            system="你是一个友好的助手"
        )

        # 流式请求
        async for chunk in client.generate_streaming_response(
            messages=[{"role": "user", "content": "讲个故事"}]
        ):
            print(chunk, end="")
        ```
    """

    # 重试配置
    MAX_RETRIES = 3
    RETRY_DELAY_BASE = 1.0
    RETRY_STATUS_CODES = {429, 500, 502, 503, 504}

    def __init__(self, config: Optional[LLMConfig] = None) -> None:
        """初始化 LLM 客户端

        Args:
            config: LLM 配置，为 None 时使用环境变量和默认值
        """
        self.config = config or LLMConfig()

        # API 配置 - 优先使用 settings，其次使用环境变量
        from app.config.settings import settings

        self.api_url = settings.OPENROUTER_BASE_URL or os.getenv(
            "OPENROUTER_API_URL", "https://openrouter.ai/api/v1"
        )
        self.api_key = settings.OPENROUTER_API_KEY or os.getenv("OPENROUTER_API_KEY", "")

        # 从配置读取参数
        self.model = self.config.model
        self.max_tokens = self.config.max_tokens
        self.temperature = self.config.temperature
        self.timeout = self.config.timeout

        # HTTP 客户端配置
        self.headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "HTTP-Referer": "https://riverbit.ai",
            "X-Title": "Riverbit AI Agent Core",
        }

        # 验证 API Key 配置
        if not self.api_key:
            logger.warning("OpenRouter API Key 未配置，部分功能可能无法使用")

        logger.debug(f"LLM 客户端初始化: model={self.model}, timeout={self.timeout}s")

    async def generate_response(
        self,
        messages: List[Dict[str, str]],
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        tools: Optional[List[Dict[str, Any]]] = None,
        model: Optional[str] = None,
    ) -> str:
        """生成响应

        Args:
            messages: 消息列表，格式 [{"role": "user", "content": "..."}, ...]
            system: 系统提示词
            temperature: 温度参数
            max_tokens: 最大 token 数
            tools: 工具定义列表
            model: 模型名称（覆盖默认）

        Returns:
            生成的响应文本

        Raises:
            LLMError: LLM 调用失败
            LLMRateLimitError: 速率限制
            LLMAPIError: API 错误
        """
        start_time = time.time()
        try:
            logger.debug(f"生成响应: {len(messages)} 条消息, model={model or self.model}")

            # 构建请求体 (OpenAI 兼容格式)
            built_messages = self._build_messages(messages, system)
            request_body: Dict[str, Any] = {
                "model": model or self.model,
                "messages": built_messages,
                "max_tokens": max_tokens or self.max_tokens,
                "temperature": temperature if temperature is not None else self.temperature,
            }

            # 添加工具
            if tools:
                request_body["tools"] = tools
                request_body["tool_choice"] = "auto"

            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await self._request_with_retry(
                    client,
                    "POST",
                    f"{self.api_url}/chat/completions",
                    headers=self.headers,
                    json=request_body,
                )
                data = response.json()

            # 提取响应内容
            if data.get("choices") and len(data["choices"]) > 0:
                choice = data["choices"][0]
                if choice.get("message"):
                    message = choice["message"]

                    # 检查是否有工具调用
                    if message.get("tool_calls"):
                        # 返回工具调用信息（JSON 格式）
                        return json.dumps(
                            {
                                "type": "tool_calls",
                                "tool_calls": message["tool_calls"],
                            },
                            ensure_ascii=False,
                        )

                    if message.get("content"):
                        result = message["content"]
                        elapsed = time.time() - start_time
                        usage = data.get("usage", {})
                        logger.debug(
                            f"响应完成: {len(result)} 字符, "
                            f"tokens(in={usage.get('prompt_tokens', '?')}, "
                            f"out={usage.get('completion_tokens', '?')}), "
                            f"耗时 {elapsed:.2f}s"
                        )
                        return result

            logger.warning("OpenRouter API 返回空响应")
            return ""

        except (LLMError, LLMRateLimitError, LLMAPIError):
            raise
        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"生成响应失败 (耗时 {elapsed:.2f}s): {type(e).__name__}: {e}")
            raise LLMError(f"生成响应失败: {e}") from e

    async def generate_json_response(
        self,
        messages: List[Dict[str, str]],
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        model: Optional[str] = None,
    ) -> Dict[str, Any]:
        """生成 JSON 格式响应

        Args:
            messages: 消息列表
            system: 系统提示词
            temperature: 温度参数
            model: 模型名称

        Returns:
            解析后的 JSON 对象
        """
        response_text = ""
        try:
            # 在系统提示中强调返回 JSON
            json_system = (system or "") + "\n\n请确保返回有效的 JSON 格式。"

            response_text = await self.generate_response(
                messages=messages,
                system=json_system,
                temperature=temperature or 0.3,
                model=model,
            )

            # 尝试提取 JSON
            response_text = response_text.strip()

            # 如果响应被代码块包裹，提取内容
            if response_text.startswith("```"):
                lines = response_text.split("\n")
                response_text = "\n".join(lines[1:-1])

            return json.loads(response_text)

        except json.JSONDecodeError as e:
            logger.error(f"JSON 解析失败: {e}")
            logger.debug(f"原始响应: {response_text[:500]}")
            raise ValueError(f"无效的 JSON 响应: {e}") from e

    async def generate_streaming_response(
        self,
        messages: List[Dict[str, str]],
        system: Optional[str] = None,
        temperature: Optional[float] = None,
        model: Optional[str] = None,
    ) -> AsyncGenerator[str, None]:
        """生成流式响应

        Args:
            messages: 消息列表
            system: 系统提示词
            temperature: 温度参数
            model: 模型名称

        Yields:
            文本片段

        Raises:
            LLMError: LLM 调用失败
        """
        start_time = time.time()
        char_count = 0

        try:
            logger.debug(f"开始流式响应: {len(messages)} 条消息, model={model or self.model}")

            # 构建请求体
            built_messages = self._build_messages(messages, system)
            request_body: Dict[str, Any] = {
                "model": model or self.model,
                "messages": built_messages,
                "max_tokens": self.max_tokens,
                "temperature": temperature if temperature is not None else self.temperature,
                "stream": True,
            }

            async with httpx.AsyncClient(timeout=self.timeout) as client:
                async with client.stream(
                    "POST",
                    f"{self.api_url}/chat/completions",
                    headers=self.headers,
                    json=request_body,
                ) as response:
                    # 检查状态码
                    if response.status_code == 429:
                        raise LLMRateLimitError("流式请求被速率限制")
                    if response.status_code >= 400:
                        error_text = await response.aread()
                        raise LLMAPIError(response.status_code, error_text.decode()[:500])

                    async for line in response.aiter_lines():
                        if not line:
                            continue
                        if line.startswith("data: "):
                            data_str = line[6:]
                            if data_str.strip() == "[DONE]":
                                break
                            try:
                                data = json.loads(data_str)
                                if data.get("choices") and len(data["choices"]) > 0:
                                    delta = data["choices"][0].get("delta", {})
                                    content = delta.get("content", "")
                                    if content:
                                        char_count += len(content)
                                        yield content
                            except json.JSONDecodeError:
                                logger.debug(f"跳过无效流数据: {data_str[:100]}")
                                continue

            elapsed = time.time() - start_time
            logger.debug(f"流式响应完成: {char_count} 字符, 耗时 {elapsed:.2f}s")

        except (LLMError, LLMRateLimitError, LLMAPIError):
            raise
        except httpx.TimeoutException as e:
            elapsed = time.time() - start_time
            logger.error(f"流式请求超时 (耗时 {elapsed:.2f}s)")
            raise LLMError(f"流式请求超时: {e}") from e
        except Exception as e:
            elapsed = time.time() - start_time
            logger.error(f"流式响应失败 (耗时 {elapsed:.2f}s): {type(e).__name__}: {e}")
            raise LLMError(f"流式响应失败: {e}") from e

    async def _request_with_retry(
        self,
        client: httpx.AsyncClient,
        method: str,
        url: str,
        **kwargs: Any,
    ) -> httpx.Response:
        """带重试的 HTTP 请求"""
        import asyncio

        last_error: Optional[Exception] = None

        for attempt in range(self.MAX_RETRIES):
            try:
                start_time = time.time()
                response = await client.request(method, url, **kwargs)
                elapsed = time.time() - start_time

                logger.debug(
                    f"API 请求完成: {method} {url} -> {response.status_code} ({elapsed:.2f}s)"
                )

                # 处理速率限制
                if response.status_code == 429:
                    retry_after = int(response.headers.get("Retry-After", "5"))
                    logger.warning(
                        f"速率限制触发，等待 {retry_after}s 后重试 "
                        f"(尝试 {attempt + 1}/{self.MAX_RETRIES})"
                    )
                    if attempt < self.MAX_RETRIES - 1:
                        await asyncio.sleep(retry_after)
                        continue
                    raise LLMRateLimitError(f"速率限制: 重试 {self.MAX_RETRIES} 次后仍失败")

                # 处理可重试错误
                if response.status_code in self.RETRY_STATUS_CODES:
                    delay = self.RETRY_DELAY_BASE * (2**attempt)
                    logger.warning(
                        f"服务器错误 {response.status_code}，{delay:.1f}s 后重试 "
                        f"(尝试 {attempt + 1}/{self.MAX_RETRIES})"
                    )
                    if attempt < self.MAX_RETRIES - 1:
                        await asyncio.sleep(delay)
                        continue

                response.raise_for_status()
                return response

            except httpx.TimeoutException as e:
                delay = self.RETRY_DELAY_BASE * (2**attempt)
                logger.warning(
                    f"请求超时，{delay:.1f}s 后重试 (尝试 {attempt + 1}/{self.MAX_RETRIES})"
                )
                last_error = e
                if attempt < self.MAX_RETRIES - 1:
                    await asyncio.sleep(delay)
                    continue

            except httpx.HTTPStatusError as e:
                last_error = e
                error_body = e.response.text[:500] if e.response.text else "无响应内容"
                logger.error(f"HTTP 错误: {e.response.status_code} - {error_body}")
                raise LLMAPIError(e.response.status_code, error_body) from e

        raise LLMError(f"请求失败，已重试 {self.MAX_RETRIES} 次: {last_error}")

    def _build_messages(
        self,
        messages: List[Dict[str, str]],
        system: Optional[str],
    ) -> List[Dict[str, str]]:
        """构建消息列表（OpenAI 格式）"""
        result = []

        if system:
            result.append({"role": "system", "content": system})

        result.extend(messages)
        return result


# ============================================================================
# 全局客户端管理
# ============================================================================

_default_client: Optional[LLMClient] = None
_subagent_client: Optional[LLMClient] = None


def get_llm(config: Optional[LLMConfig] = None) -> LLMClient:
    """获取 LLM 客户端

    Args:
        config: LLM 配置，为 None 时使用默认配置

    Returns:
        LLM 客户端实例
    """
    global _default_client

    if config:
        # 如果提供了配置，创建新客户端
        return LLMClient(config)

    # 使用默认客户端（懒加载）
    if _default_client is None:
        _default_client = LLMClient()

    return _default_client


def get_subagent_llm() -> LLMClient:
    """获取子 Agent 专用 LLM 客户端

    使用轻量级模型以提高响应速度和降低成本。

    Returns:
        LLM 客户端实例
    """
    global _subagent_client

    if _subagent_client is None:
        # 子 Agent 使用更快的模型
        config = LLMConfig(
            model=ModelPresets.LIGHTWEIGHT,
            temperature=0.5,
            max_tokens=2048,
        )
        _subagent_client = LLMClient(config)

    return _subagent_client


# ============================================================================
# 导出
# ============================================================================

__all__ = [
    "LLMClient",
    "LLMError",
    "LLMRateLimitError",
    "LLMAPIError",
    "ModelPresets",
    "get_llm",
    "get_subagent_llm",
]
