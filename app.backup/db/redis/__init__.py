"""
Redis 模块

提供 Redis 客户端和 Key 管理功能。
"""

from app.db.redis.client import (
    close_redis_client,
    create_redis_client,
    get_redis,
    get_redis_client,
    ping_redis,
)
from app.db.redis.keys import (
    RedisKeyBuilder,
    RedisNamespace,
    redis_keys,
)

__all__ = [
    # 客户端
    "get_redis_client",
    "get_redis",
    "create_redis_client",
    "close_redis_client",
    "ping_redis",
    # Key 构建器
    "RedisKeyBuilder",
    "RedisNamespace",
    "redis_keys",
]
