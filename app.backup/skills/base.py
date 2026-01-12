"""
Skills 基类和注册器模块

提供技能系统的核心抽象和注册机制：
- BaseSkill: 技能基类
- SkillWithDependencies: 支持依赖注入的技能基类
- SkillRegistry: 技能注册表（单例模式）
- register_skill: 类装饰器，自动注册技能类
- skill: 函数装饰器，将函数注册为技能工具
"""

from abc import ABC, abstractmethod
from typing import Any, Callable, Dict, List, Optional, Type, TypeVar
from dataclasses import dataclass, field
import functools
import logging

logger = logging.getLogger(__name__)

T = TypeVar("T", bound="BaseSkill")


@dataclass
class SkillMetadata:
    """技能元数据"""
    name: str
    description: str
    version: str = "1.0.0"
    author: str = "Delta Terminal"
    tags: List[str] = field(default_factory=list)
    enabled: bool = True


@dataclass
class ToolMetadata:
    """工具函数元数据"""
    name: str
    description: str
    parameters: Dict[str, Any]
    returns: Optional[str] = None
    examples: List[str] = field(default_factory=list)


class BaseSkill(ABC):
    """
    技能基类

    所有技能类都应继承此基类并实现 get_tools 方法。

    Attributes:
        name: 技能名称，用于注册和查找
        description: 技能描述，说明技能功能

    Example:
        class MySkill(BaseSkill):
            name = "my_skill"
            description = "示例技能"

            def get_tools(self) -> List[Callable]:
                return [self.tool_a, self.tool_b]

            def tool_a(self, param: str) -> str:
                return f"执行工具 A: {param}"
    """

    name: str = ""
    description: str = ""
    version: str = "1.0.0"

    def __init__(self) -> None:
        """初始化技能实例"""
        if not self.name:
            self.name = self.__class__.__name__.lower().replace("skill", "")
        self._tools: List[Callable] = []
        self._metadata: Optional[SkillMetadata] = None

    @property
    def metadata(self) -> SkillMetadata:
        """获取技能元数据"""
        if self._metadata is None:
            self._metadata = SkillMetadata(
                name=self.name,
                description=self.description,
                version=self.version
            )
        return self._metadata

    @abstractmethod
    def get_tools(self) -> List[Callable]:
        """
        返回该技能提供的工具函数列表

        Returns:
            List[Callable]: 工具函数列表，每个函数应使用 @skill 装饰器标注
        """
        pass

    def initialize(self) -> None:
        """
        技能初始化钩子

        子类可重写此方法执行初始化逻辑（如连接数据库、加载配置等）
        """
        pass

    def cleanup(self) -> None:
        """
        技能清理钩子

        子类可重写此方法执行清理逻辑（如关闭连接、释放资源等）
        """
        pass

    def __repr__(self) -> str:
        return f"<{self.__class__.__name__}(name={self.name}, tools={len(self.get_tools())})>"


class SkillWithDependencies(BaseSkill):
    """
    支持依赖注入的技能基类

    允许技能声明依赖的其他服务或资源，在初始化时自动注入。

    Attributes:
        dependencies: 依赖声明字典，key 为依赖名称，value 为依赖类型或工厂函数

    Example:
        class TradingSkill(SkillWithDependencies):
            name = "trading"
            description = "交易技能"
            dependencies = {
                "exchange": ExchangeConnector,
                "risk_manager": RiskManagerService,
            }

            def get_tools(self) -> List[Callable]:
                return [self.place_order]

            def place_order(self, symbol: str, amount: float) -> dict:
                # 使用注入的依赖
                self.exchange.place_order(symbol, amount)
    """

    dependencies: Dict[str, Type[Any]] = {}

    def __init__(self, **kwargs: Any) -> None:
        """
        初始化技能实例并注入依赖

        Args:
            **kwargs: 依赖实例，key 应与 dependencies 中声明的名称匹配
        """
        super().__init__()
        self._injected_dependencies: Dict[str, Any] = {}

        # 注入依赖
        for dep_name, dep_type in self.dependencies.items():
            if dep_name in kwargs:
                self._injected_dependencies[dep_name] = kwargs[dep_name]
                setattr(self, dep_name, kwargs[dep_name])
            else:
                logger.warning(
                    f"技能 {self.name} 缺少依赖 {dep_name}，将使用 None"
                )
                setattr(self, dep_name, None)

    def inject_dependency(self, name: str, instance: Any) -> None:
        """
        运行时注入依赖

        Args:
            name: 依赖名称
            instance: 依赖实例
        """
        self._injected_dependencies[name] = instance
        setattr(self, name, instance)
        logger.debug(f"技能 {self.name} 注入依赖: {name}")

    def get_dependency(self, name: str) -> Optional[Any]:
        """
        获取已注入的依赖

        Args:
            name: 依赖名称

        Returns:
            依赖实例，如果未注入则返回 None
        """
        return self._injected_dependencies.get(name)


class SkillRegistry:
    """
    技能注册表 - 单例模式

    管理所有已注册的技能，提供技能注册、获取、实例化等功能。

    Example:
        # 注册技能
        SkillRegistry.register(MySkill)

        # 获取技能实例
        skill = SkillRegistry.get("my_skill")

        # 获取所有工具
        tools = SkillRegistry.get_all_tools()
    """

    _instance: Optional["SkillRegistry"] = None
    _skills: Dict[str, Type[BaseSkill]] = {}
    _instances: Dict[str, BaseSkill] = {}
    _initialized: bool = False

    def __new__(cls) -> "SkillRegistry":
        """单例模式实现"""
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    @classmethod
    def register(cls, skill_class: Type[BaseSkill]) -> Type[BaseSkill]:
        """
        注册技能类

        Args:
            skill_class: 继承自 BaseSkill 的技能类

        Returns:
            注册的技能类（便于作为装饰器使用）

        Raises:
            ValueError: 如果技能名称为空或已存在
            TypeError: 如果 skill_class 不是 BaseSkill 的子类
        """
        if not isinstance(skill_class, type) or not issubclass(skill_class, BaseSkill):
            raise TypeError(f"{skill_class} 必须是 BaseSkill 的子类")

        # 获取技能名称
        skill_name = skill_class.name or skill_class.__name__.lower().replace("skill", "")

        if not skill_name:
            raise ValueError(f"技能类 {skill_class.__name__} 必须定义 name 属性")

        if skill_name in cls._skills:
            logger.warning(f"技能 {skill_name} 已存在，将被覆盖")

        cls._skills[skill_name] = skill_class
        logger.info(f"注册技能: {skill_name} ({skill_class.__name__})")

        return skill_class

    @classmethod
    def unregister(cls, name: str) -> bool:
        """
        注销技能

        Args:
            name: 技能名称

        Returns:
            是否成功注销
        """
        if name in cls._skills:
            del cls._skills[name]
            if name in cls._instances:
                instance = cls._instances[name]
                instance.cleanup()
                del cls._instances[name]
            logger.info(f"注销技能: {name}")
            return True
        return False

    @classmethod
    def get(cls, name: str, **kwargs: Any) -> BaseSkill:
        """
        获取技能实例（延迟实例化）

        Args:
            name: 技能名称
            **kwargs: 传递给技能构造函数的参数（用于依赖注入）

        Returns:
            技能实例

        Raises:
            KeyError: 如果技能未注册
        """
        if name not in cls._skills:
            raise KeyError(f"技能 {name} 未注册")

        # 延迟实例化
        if name not in cls._instances:
            skill_class = cls._skills[name]
            instance = skill_class(**kwargs)
            instance.initialize()
            cls._instances[name] = instance
            logger.debug(f"实例化技能: {name}")

        return cls._instances[name]

    @classmethod
    def get_or_none(cls, name: str, **kwargs: Any) -> Optional[BaseSkill]:
        """
        获取技能实例，如果不存在返回 None

        Args:
            name: 技能名称
            **kwargs: 传递给技能构造函数的参数

        Returns:
            技能实例或 None
        """
        try:
            return cls.get(name, **kwargs)
        except KeyError:
            return None

    @classmethod
    def get_all(cls, **kwargs: Any) -> Dict[str, BaseSkill]:
        """
        获取所有已注册技能的实例

        Args:
            **kwargs: 传递给技能构造函数的参数

        Returns:
            技能名称到实例的映射
        """
        return {name: cls.get(name, **kwargs) for name in cls._skills}

    @classmethod
    def get_all_tools(cls, **kwargs: Any) -> List[Callable]:
        """
        获取所有技能提供的工具函数列表

        Args:
            **kwargs: 传递给技能构造函数的参数

        Returns:
            所有工具函数的列表
        """
        tools: List[Callable] = []
        for name in cls._skills:
            skill = cls.get(name, **kwargs)
            tools.extend(skill.get_tools())
        return tools

    @classmethod
    def get_tools_by_skill(cls, skill_name: str, **kwargs: Any) -> List[Callable]:
        """
        获取指定技能的工具函数列表

        Args:
            skill_name: 技能名称
            **kwargs: 传递给技能构造函数的参数

        Returns:
            指定技能的工具函数列表
        """
        skill = cls.get(skill_name, **kwargs)
        return skill.get_tools()

    @classmethod
    def list_skills(cls) -> List[str]:
        """
        列出所有已注册的技能名称

        Returns:
            技能名称列表
        """
        return list(cls._skills.keys())

    @classmethod
    def has_skill(cls, name: str) -> bool:
        """
        检查技能是否已注册

        Args:
            name: 技能名称

        Returns:
            是否已注册
        """
        return name in cls._skills

    @classmethod
    def clear(cls) -> None:
        """
        清空所有注册的技能（主要用于测试）
        """
        # 清理所有实例
        for instance in cls._instances.values():
            instance.cleanup()

        cls._skills.clear()
        cls._instances.clear()
        logger.info("已清空技能注册表")

    @classmethod
    def get_skill_info(cls, name: str) -> Dict[str, Any]:
        """
        获取技能详细信息

        Args:
            name: 技能名称

        Returns:
            包含技能信息的字典
        """
        if name not in cls._skills:
            raise KeyError(f"技能 {name} 未注册")

        skill_class = cls._skills[name]
        instance = cls.get_or_none(name)

        return {
            "name": name,
            "class": skill_class.__name__,
            "description": skill_class.description,
            "version": skill_class.version,
            "instantiated": name in cls._instances,
            "tools_count": len(instance.get_tools()) if instance else 0,
        }


def register_skill(cls: Type[T]) -> Type[T]:
    """
    装饰器：自动注册技能类

    将技能类添加到 SkillRegistry 中。

    Example:
        @register_skill
        class MySkill(BaseSkill):
            name = "my_skill"
            description = "我的技能"

            def get_tools(self) -> List[Callable]:
                return []
    """
    SkillRegistry.register(cls)
    return cls


def skill(
    name: str,
    description: str,
    parameters: Optional[Dict[str, Any]] = None,
    returns: Optional[str] = None,
    examples: Optional[List[str]] = None
) -> Callable[[Callable], Callable]:
    """
    装饰器：将函数标记为技能工具

    为函数添加元数据，使其可以被 AI Agent 发现和调用。

    Args:
        name: 工具名称
        description: 工具描述
        parameters: 参数定义（JSON Schema 格式）
        returns: 返回值描述
        examples: 使用示例列表

    Example:
        class MarketSkill(BaseSkill):
            name = "market"
            description = "市场数据技能"

            @skill(
                name="get_price",
                description="获取交易对当前价格",
                parameters={
                    "symbol": {
                        "type": "string",
                        "description": "交易对符号，如 BTC/USDT"
                    }
                },
                returns="当前价格（float）"
            )
            def get_price(self, symbol: str) -> float:
                # 实现获取价格逻辑
                return 50000.0

            def get_tools(self) -> List[Callable]:
                return [self.get_price]
    """
    def decorator(func: Callable) -> Callable:
        # 存储工具元数据
        func._skill_metadata = ToolMetadata(
            name=name,
            description=description,
            parameters=parameters or {},
            returns=returns,
            examples=examples or []
        )

        @functools.wraps(func)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            return func(*args, **kwargs)

        # 复制元数据到 wrapper
        wrapper._skill_metadata = func._skill_metadata

        return wrapper

    return decorator


def get_tool_metadata(func: Callable) -> Optional[ToolMetadata]:
    """
    获取工具函数的元数据

    Args:
        func: 使用 @skill 装饰的函数

    Returns:
        工具元数据，如果函数未使用 @skill 装饰则返回 None
    """
    return getattr(func, "_skill_metadata", None)


def is_skill_tool(func: Callable) -> bool:
    """
    检查函数是否为技能工具

    Args:
        func: 待检查的函数

    Returns:
        是否为技能工具
    """
    return hasattr(func, "_skill_metadata")
