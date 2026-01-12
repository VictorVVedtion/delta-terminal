"""
Delta Terminal Skills 注册系统

技能（Skills）是 Delta Terminal 的核心扩展机制，允许将功能模块化为可复用的组件。
每个技能可以提供一组工具函数，供 AI Agent 调用以完成特定任务。

核心组件：
- BaseSkill: 技能基类，所有技能应继承此类
- SkillWithDependencies: 支持依赖注入的技能基类
- SkillRegistry: 技能注册表，管理所有已注册的技能
- @register_skill: 类装饰器，自动注册技能类
- @skill: 函数装饰器，将函数标记为技能工具

使用示例：

    from app.skills import BaseSkill, register_skill, skill, SkillRegistry

    @register_skill
    class MySkill(BaseSkill):
        name = "my_skill"
        description = "示例技能"

        @skill(
            name="do_something",
            description="执行某个操作",
            parameters={"param": {"type": "string", "description": "参数"}}
        )
        def do_something(self, param: str) -> str:
            return f"完成: {param}"

        def get_tools(self):
            return [self.do_something]

    # 使用技能
    skill_instance = SkillRegistry.get("my_skill")
    tools = skill_instance.get_tools()

    # 获取所有技能的工具
    all_tools = SkillRegistry.get_all_tools()
"""

from app.skills.base import (
    # 基类
    BaseSkill,
    SkillWithDependencies,
    # 注册表
    SkillRegistry,
    # 装饰器
    register_skill,
    skill,
    # 元数据
    SkillMetadata,
    ToolMetadata,
    # 工具函数
    get_tool_metadata,
    is_skill_tool,
)

__all__ = [
    # 基类
    "BaseSkill",
    "SkillWithDependencies",
    # 注册表
    "SkillRegistry",
    # 装饰器
    "register_skill",
    "skill",
    # 元数据
    "SkillMetadata",
    "ToolMetadata",
    # 工具函数
    "get_tool_metadata",
    "is_skill_tool",
]

__version__ = "1.0.0"
