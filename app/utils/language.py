"""
语言检测工具

根据用户输入自动检测语言，用于选择对应的 prompt 模板。
"""

import re


def detect_language(text: str) -> str:
    """
    检测文本语言

    Args:
        text: 用户输入文本

    Returns:
        "zh" - 中文
        "en" - 英文（默认）

    检测逻辑：
    1. 如果包含中文字符 → 返回 "zh"
    2. 否则 → 返回 "en"
    """
    if not text or not text.strip():
        return "en"

    # 检测中文字符（包括中文标点）
    # \u4e00-\u9fff: CJK 统一汉字
    # \u3400-\u4dbf: CJK 扩展 A
    # \uf900-\ufaff: CJK 兼容汉字
    chinese_pattern = re.compile(r"[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]")

    if chinese_pattern.search(text):
        return "zh"

    return "en"
