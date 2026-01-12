"""
Card Skill - 返回 A2UI 卡片的工具

LLM 通过调用 return_card 工具来返回卡片，而不是在文本中输出 JSON。
"""

from app.skills.card.skill import CardSkill

__all__ = ["CardSkill"]
