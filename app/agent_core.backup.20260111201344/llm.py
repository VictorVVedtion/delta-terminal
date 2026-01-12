"""
LLM 客户端配置

使用 OpenRouter 作为 LLM 网关，支持灵活切换各种模型
"""

from langchain_core.language_models import BaseChatModel
from langchain_openai import ChatOpenAI

from app.config.settings import settings


def get_llm(model: str | None = None, temperature: float = 0) -> ChatOpenAI:
    """
    获取 OpenRouter LLM 客户端

    Args:
        model: 模型名称，如 "anthropic/claude-sonnet-4"、"openai/gpt-4o"
        temperature: 温度参数，默认 0 (确定性输出)

    Returns:
        ChatOpenAI: LangChain 兼容的 LLM 客户端
    """
    return ChatOpenAI(
        model=model or settings.AGENT_MODEL,
        openai_api_key=settings.OPENROUTER_API_KEY,
        openai_api_base=settings.OPENROUTER_BASE_URL,
        temperature=temperature,
        stream_usage=True,  # 启用流式模式下的 token 统计
        # OpenAI 标准的流式 usage 选项
        model_kwargs={"stream_options": {"include_usage": True}},
        # OpenRouter 特定 headers
        default_headers={
            "HTTP-Referer": "https://riverbit.io",
            "X-Title": "Riverbit AI Agent",
        },
    )


def get_subagent_llm(
    model: str | BaseChatModel,
    temperature: float | None = None,
) -> BaseChatModel:
    """
    获取 SubAgent 的 LLM 实例

    如果 model 已经是 BaseChatModel 实例，直接返回。
    如果是字符串，创建新的 ChatOpenAI 实例。

    Args:
        model: 模型名称（str）或已存在的 LLM 实例（BaseChatModel）
        temperature: 温度参数，None 则使用默认值 0

    Returns:
        BaseChatModel: LangChain 兼容的 LLM 客户端
    """
    if isinstance(model, BaseChatModel):
        return model

    return get_llm(
        model=model,
        temperature=temperature if temperature is not None else 0,
    )
