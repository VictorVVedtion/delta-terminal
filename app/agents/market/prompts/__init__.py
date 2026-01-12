"""
Market Agent Prompt 加载器

直接加载当前目录下的 .md 模板文件。

Example:
    from app.agents.market.prompts import load_prompt

    prompt = load_prompt("main_zh", wallet_address="0x123", mode="strategy")
"""

from pathlib import Path
from typing import Any

from jinja2 import Environment, FileSystemLoader, select_autoescape

_PROMPTS_DIR = Path(__file__).parent
_env: Environment | None = None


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
        name: prompt 名称（不含 .md 后缀），如 "main_zh", "analysis"
        **context: Jinja2 模板变量

    Returns:
        渲染后的 prompt 文本

    Example:
        prompt = load_prompt("main_zh", wallet_address="0x123", mode="strategy")
    """
    template = _get_env().get_template(f"{name}.md")
    return template.render(**context)


def load_raw(name: str) -> str:
    """
    加载原始 prompt 文本（不渲染模板变量）

    Args:
        name: prompt 名称（不含 .md 后缀）

    Returns:
        原始 prompt 文本
    """
    file_path = _PROMPTS_DIR / f"{name}.md"
    if not file_path.exists():
        raise FileNotFoundError(f"Prompt not found: {file_path}")
    return file_path.read_text(encoding="utf-8")
