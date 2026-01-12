"""
Pydantic 基础模型

提供自动驼峰转换功能,统一 API 响应格式
"""

from pydantic import BaseModel, ConfigDict


def to_camel(string: str) -> str:
    """
    将下划线命名转换为驼峰命名

    Examples:
        >>> to_camel('user_id')
        'userId'
        >>> to_camel('strategy_name')
        'strategyName'
    """
    components = string.split("_")
    return components[0] + "".join(x.title() for x in components[1:])


class CamelCaseModel(BaseModel):
    """
    自动驼峰转换的基础模型

    所有需要返回给前端的 Schema 都应该继承这个类

    特性:
    - 自动将 snake_case 字段转换为 camelCase 返回给前端
    - 同时接受 camelCase 和 snake_case 的输入
    - 支持从 ORM 模型创建

    Examples:
        >>> class UserResponse(CamelCaseModel):
        ...     user_id: int
        ...     user_name: str

        >>> user = UserResponse(user_id=1, user_name="Alice")
        >>> user.model_dump(by_alias=True)
        {'userId': 1, 'userName': 'Alice'}

        >>> # 也可以接受驼峰输入
        >>> user = UserResponse(userId=1, userName="Alice")
        >>> user.user_id
        1
    """

    model_config = ConfigDict(
        # 自动生成驼峰 alias
        alias_generator=to_camel,
        # 同时接受 camelCase 和 snake_case
        populate_by_name=True,
        # 支持从 ORM 对象创建
        from_attributes=True,
        # 使用枚举值而不是枚举对象
        use_enum_values=True,
    )
