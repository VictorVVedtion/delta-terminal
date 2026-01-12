"""
Trading Agent Prompt 加载器

加载和渲染 Trading Agent 的提示词模板。

支持的模板:
- main_zh.md: 中文主提示词
- main_en.md: 英文主提示词

Example:
    from app.agents.trading.prompts import load_prompt

    prompt = load_prompt("main_zh", wallet_address="0x123", mode="strategy")
"""

from pathlib import Path
from typing import Any, Optional

from jinja2 import Environment, FileSystemLoader, select_autoescape

_PROMPTS_DIR = Path(__file__).parent
_env: Optional[Environment] = None


def _get_env() -> Environment:
    """获取 Jinja2 环境（延迟初始化）"""
    global _env
    if _env is None:
        _env = Environment(
            loader=FileSystemLoader(_PROMPTS_DIR),
            trim_blocks=True,
            lstrip_blocks=True,
            autoescape=select_autoescape(disabled_extensions=("md",)),
        )
    return _env


def load_prompt(name: str, **context: Any) -> str:
    """
    加载并渲染 prompt 模板

    Args:
        name: prompt 名称（不含 .md 后缀），如 "main_zh", "main_en"
        **context: Jinja2 模板变量
            - wallet_address: 钱包地址
            - mode: 运行模式 (strategy/chat)
            - account_balance: 账户余额

    Returns:
        渲染后的 prompt 文本

    Example:
        prompt = load_prompt("main_zh", wallet_address="0x123", mode="strategy")
    """
    try:
        template = _get_env().get_template(f"{name}.md")
        return template.render(**context)
    except Exception:
        # 如果模板不存在，返回内置的默认模板
        return _get_default_prompt(name, **context)


def load_raw(name: str) -> str:
    """
    加载原始 prompt 文本（不渲染模板变量）

    Args:
        name: prompt 名称（不含 .md 后缀）

    Returns:
        原始 prompt 文本

    Raises:
        FileNotFoundError: 如果模板文件不存在
    """
    file_path = _PROMPTS_DIR / f"{name}.md"
    if not file_path.exists():
        raise FileNotFoundError(f"Prompt not found: {file_path}")
    return file_path.read_text(encoding="utf-8")


def _get_default_prompt(name: str, **context: Any) -> str:
    """
    获取默认提示词（当模板文件不存在时使用）

    Args:
        name: prompt 名称
        **context: 上下文变量

    Returns:
        默认提示词
    """
    from app.agents.trading.prompts.system import (
        TRADING_AGENT_SYSTEM_PROMPT_ZH,
        TRADING_AGENT_SYSTEM_PROMPT_EN,
    )

    if "zh" in name:
        template = TRADING_AGENT_SYSTEM_PROMPT_ZH
    else:
        template = TRADING_AGENT_SYSTEM_PROMPT_EN

    # 简单的变量替换
    for key, value in context.items():
        template = template.replace(f"{{{{ {key} }}}}", str(value))
        template = template.replace(f"{{{{{key}}}}}", str(value))

    return template


__all__ = [
    "load_prompt",
    "load_raw",
]
