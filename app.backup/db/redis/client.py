"""
Redis 客户端配置

提供 Redis 异步客户端的创建和管理。
"""

from typing import Optional

from redis import asyncio as aioredis

from app.config.settings import settings


# 全局 Redis 客户端实例
_redis_client: Optional[aioredis.Redis] = None


def get_redis_client() -> aioredis.Redis:
    """
    获取 Redis 异步客户端实例

    使用单例模式，确保全局只有一个 Redis 连接池。

    Returns:
        Redis 异步客户端实例

    Example:
        redis = get_redis_client()
        await redis.set("key", "value")
        value = await redis.get("key")
    """
    global _redis_client

    if _redis_client is None:
        _redis_client = create_redis_client()

    return _redis_client


def create_redis_client(
    host: Optional[str] = None,
    port: Optional[int] = None,
    password: Optional[str] = None,
    db: Optional[int] = None,
    max_connections: Optional[int] = None,
    decode_responses: bool = True,
) -> aioredis.Redis:
    """
    创建新的 Redis 客户端实例

    Args:
        host: Redis 主机地址，默认使用配置
        port: Redis 端口，默认使用配置
        password: Redis 密码，默认使用配置
        db: Redis 数据库编号，默认使用配置
        max_connections: 最大连接数，默认使用配置
        decode_responses: 是否自动解码响应

    Returns:
        Redis 异步客户端实例
    """
    return aioredis.Redis(
        host=host or settings.REDIS_HOST,
        port=port or settings.REDIS_PORT,
        password=password or settings.REDIS_PASSWORD or None,
        db=db if db is not None else settings.REDIS_DB,
        max_connections=max_connections or settings.REDIS_MAX_CONNECTIONS,
        decode_responses=decode_responses,
    )


async def close_redis_client() -> None:
    """
    关闭全局 Redis 客户端连接

    应在应用关闭时调用。
    """
    global _redis_client

    if _redis_client is not None:
        await _redis_client.close()
        _redis_client = None


async def ping_redis() -> bool:
    """
    检查 Redis 连接是否正常

    Returns:
        连接是否正常
    """
    try:
        redis = get_redis_client()
        await redis.ping()
        return True
    except Exception:
        return False


def get_redis() -> aioredis.Redis:
    """
    get_redis_client 的别名

    为兼容性提供。

    Returns:
        Redis 异步客户端实例
    """
    return get_redis_client()


__all__ = [
    "get_redis_client",
    "get_redis",
    "create_redis_client",
    "close_redis_client",
    "ping_redis",
]
