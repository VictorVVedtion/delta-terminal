"""
Skills 包

提供跨 Agent 共享的可复用能力模块
"""

from app.skills.base import BaseSkill
from app.skills.card import CardSkill
from app.skills.registry import SkillRegistry, get_skill, register_skill

__all__ = [
    "BaseSkill",
    "CardSkill",
    "SkillRegistry",
    "register_skill",
    "get_skill",
]
