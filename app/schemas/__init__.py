"""
Pydantic Schema 包

按业务模块组织:
- base.py: 基础模型类

未来扩展:
- agent/: AI Agent 相关 Schema
"""

from app.schemas.base import CamelCaseModel

__all__ = [
    "CamelCaseModel",
]
