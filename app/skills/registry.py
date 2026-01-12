"""
Skill 注册表

管理 Skill 的注册和实例化
"""

from typing import Any, Type

from app.skills.base import BaseSkill


class SkillRegistry:
    """
    Skill 注册表

    用于管理 Skill 的注册和按需实例化。支持依赖注入。

    Example:
        # 注册 Skill
        @SkillRegistry.register
        class MarketDataSkill(BaseSkill):
            ...

        # 获取 Skill 实例
        skill = SkillRegistry.create("market_data", client=hyperliquid_client)

        # 获取所有已注册的 Skill
        all_skills = SkillRegistry.list_skills()
    """

    _skills: dict[str, Type[BaseSkill]] = {}
    _instances: dict[str, BaseSkill] = {}  # 缓存的 Skill 实例

    @classmethod
    def register(cls, skill_cls: Type[BaseSkill]) -> Type[BaseSkill]:
        """
        注册 Skill 类

        可用作装饰器：
            @SkillRegistry.register
            class MySkill(BaseSkill):
                name = "my_skill"
                ...

        Args:
            skill_cls: Skill 类

        Returns:
            原 Skill 类（用于装饰器链）

        Raises:
            ValueError: Skill 名称为空或已存在
        """
        if not skill_cls.name:
            raise ValueError(
                f"Skill class {skill_cls.__name__} must define 'name' attribute"
            )

        if skill_cls.name in cls._skills:
            raise ValueError(f"Skill '{skill_cls.name}' is already registered")

        cls._skills[skill_cls.name] = skill_cls
        return skill_cls

    @classmethod
    def unregister(cls, name: str) -> None:
        """
        注销 Skill

        Args:
            name: Skill 名称
        """
        cls._skills.pop(name, None)
        cls._instances.pop(name, None)

    @classmethod
    def create(cls, name: str, **dependencies: Any) -> BaseSkill:
        """
        创建 Skill 实例

        Args:
            name: Skill 名称
            **dependencies: 依赖注入参数

        Returns:
            Skill 实例

        Raises:
            KeyError: Skill 未注册
        """
        if name not in cls._skills:
            available = list(cls._skills.keys())
            raise KeyError(f"Skill '{name}' not found. Available: {available}")

        skill_cls = cls._skills[name]
        return skill_cls(**dependencies)

    @classmethod
    def get(cls, name: str, **dependencies: Any) -> BaseSkill:
        """
        获取 Skill 实例（带缓存）

        如果没有依赖参数，会缓存实例以复用。
        有依赖参数时每次创建新实例。

        Args:
            name: Skill 名称
            **dependencies: 依赖注入参数

        Returns:
            Skill 实例
        """
        # 有依赖时不缓存
        if dependencies:
            return cls.create(name, **dependencies)

        # 无依赖时使用缓存
        if name not in cls._instances:
            cls._instances[name] = cls.create(name)
        return cls._instances[name]

    @classmethod
    def get_class(cls, name: str) -> Type[BaseSkill]:
        """
        获取 Skill 类（不实例化）

        Args:
            name: Skill 名称

        Returns:
            Skill 类
        """
        if name not in cls._skills:
            raise KeyError(f"Skill '{name}' not found")
        return cls._skills[name]

    @classmethod
    def list_skills(cls) -> list[str]:
        """
        列出所有已注册的 Skill 名称

        Returns:
            Skill 名称列表
        """
        return list(cls._skills.keys())

    @classmethod
    def get_all_tools(
        cls, skill_names: list[str] | None = None, **dependencies: Any
    ) -> list:
        """
        获取多个 Skill 的所有工具

        Args:
            skill_names: 要获取的 Skill 名称列表，None 表示所有
            **dependencies: 依赖注入参数（按 skill 名称前缀匹配）

        Returns:
            工具列表
        """
        names = skill_names or cls.list_skills()
        tools = []

        for name in names:
            # 提取该 skill 的依赖
            skill_deps = {
                k.replace(f"{name}_", ""): v
                for k, v in dependencies.items()
                if k.startswith(f"{name}_")
            }

            skill = cls.get(name, **skill_deps) if skill_deps else cls.get(name)
            tools.extend(skill.get_tools())

        return tools

    @classmethod
    def clear(cls) -> None:
        """清空注册表（主要用于测试）"""
        cls._skills.clear()
        cls._instances.clear()


# 便捷函数
def register_skill(skill_cls: Type[BaseSkill]) -> Type[BaseSkill]:
    """
    注册 Skill（装饰器）

    Example:
        @register_skill
        class MySkill(BaseSkill):
            name = "my_skill"
            ...
    """
    return SkillRegistry.register(skill_cls)


def get_skill(name: str, **dependencies: Any) -> BaseSkill:
    """
    获取 Skill 实例

    Example:
        skill = get_skill("market_data", client=my_client)
        tools = skill.get_tools()
    """
    return SkillRegistry.get(name, **dependencies)
