"""
流式 Token 过滤器

过滤 ---card--- 后的 JSON 内容，只将分析文本流式输出给用户。
"""

from dataclasses import dataclass, field

# 卡片分隔符
CARD_SEPARATOR = "---card---"


@dataclass
class StreamTokenFilter:
    """
    流式 Token 过滤器

    新架构：LLM 通过 return_card 工具返回卡片，文本全部流式输出。
    此类保留用于向后兼容，过滤旧格式的 ---card--- 内容。
    """

    in_card_section: bool = field(default=False)
    buffer: str = field(default="")

    def process(self, token: str) -> tuple[bool, str]:
        """处理 token"""
        if self.in_card_section:
            return False, ""

        self.buffer += token

        # 检测完整分隔符
        if CARD_SEPARATOR in self.buffer:
            before_sep = self.buffer.split(CARD_SEPARATOR)[0]
            self.in_card_section = True
            self.buffer = ""
            return (True, before_sep) if before_sep.strip() else (False, "")

        # 检查是否可能是分隔符前缀
        if self._might_be_separator_prefix():
            safe_output = self._get_safe_output()
            return (True, safe_output) if safe_output else (False, "")

        # 正常输出
        output = self.buffer
        self.buffer = ""
        return True, output

    def _might_be_separator_prefix(self) -> bool:
        """检查 buffer 结尾是否可能是分隔符的前缀"""
        for i in range(1, len(CARD_SEPARATOR)):
            if self.buffer.endswith(CARD_SEPARATOR[:i]):
                return True
        return False

    def _get_safe_output(self) -> str:
        """获取可以安全输出的内容"""
        keep_len = 0
        for i in range(1, len(CARD_SEPARATOR)):
            if self.buffer.endswith(CARD_SEPARATOR[:i]):
                keep_len = max(keep_len, i)

        if keep_len > 0 and keep_len < len(self.buffer):
            safe = self.buffer[:-keep_len]
            self.buffer = self.buffer[-keep_len:]
            return safe

        return ""

    def reset(self) -> None:
        """重置状态"""
        self.in_card_section = False
        self.buffer = ""
