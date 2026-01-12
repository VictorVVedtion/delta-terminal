"""
Redis数据库连接管理 - 异步版本
"""

from redis import asyncio as aioredis

from app.config.settings import settings
from app.core.logging import logger

# 全局Redis客户端实例
_redis_client: aioredis.Redis = None


async def init_redis() -> aioredis.Redis:
    """
    初始化Redis连接

    Returns:
        Redis客户端实例
    """
    global _redis_client

    if _redis_client is not None:
        return _redis_client

    try:
        # 构建Redis连接配置
        redis_config = {
            "host": settings.REDIS_HOST,
            "port": settings.REDIS_PORT,
            "db": settings.REDIS_DB,
            "encoding": "utf-8",
            "decode_responses": False,  # 保持bytes格式,在使用时手动解码
            "socket_timeout": settings.REDIS_TIMEOUT,
            "socket_connect_timeout": settings.REDIS_TIMEOUT,
            "retry_on_timeout": True,
            "health_check_interval": 30,  # 健康检查间隔
        }

        # Redis 认证配置
        # 如果同时配置了用户名和密码,使用 ACL 认证 (Redis 6.0+)
        # 如果只配置了密码,使用传统密码认证
        if settings.REDIS_USERNAME and settings.REDIS_PASSWORD:
            # ACL 认证: 用户名 + 密码
            redis_config["username"] = settings.REDIS_USERNAME
            redis_config["password"] = settings.REDIS_PASSWORD
        elif settings.REDIS_PASSWORD:
            # 传统认证: 只有密码
            redis_config["password"] = settings.REDIS_PASSWORD

        # 如果启用 SSL，添加 SSL 参数
        if settings.REDIS_USE_SSL:
            redis_config["ssl"] = True

        # 创建Redis连接
        _redis_client = aioredis.Redis(**redis_config)

        # 测试连接
        await _redis_client.ping()

        return _redis_client

    except Exception as e:
        logger.error(f"❌ Redis连接失败: {e}")
        logger.error(
            f"   配置: host={settings.REDIS_HOST}, port={settings.REDIS_PORT}, db={settings.REDIS_DB}"
        )
        logger.error(f"   Username: {settings.REDIS_USERNAME or 'default'}")
        logger.error(f"   Password: {settings.REDIS_PASSWORD}")
        raise


async def close_redis():
    """关闭Redis连接"""
    global _redis_client

    if _redis_client is not None:
        await _redis_client.close()
        _redis_client = None


def get_redis() -> aioredis.Redis:
    """
    获取Redis客户端实例

    Returns:
        Redis客户端实例

    Raises:
        RuntimeError: 如果Redis未初始化
    """
    if _redis_client is None:
        raise RuntimeError("Redis未初始化,请先调用init_redis()")
    return _redis_client
