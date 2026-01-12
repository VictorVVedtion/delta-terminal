"""
Database Module.

Provides database clients and repositories for Redis and PostgreSQL.
"""

# Re-export from submodules for convenience
from app.db.postgres import (
    Alert,
    AlertRepository,
    Base,
    BaseRepository,
    Order,
    OrderRepository,
    Strategy,
    StrategyRepository,
    User,
    UserRepository,
    async_session_factory,
    close_db,
    engine,
    get_session,
    init_db,
)
from app.db.redis import (
    RedisKeyBuilder,
    RedisNamespace,
    close_redis_client,
    create_redis_client,
    get_redis,
    get_redis_client,
    ping_redis,
    redis_keys,
)

__all__ = [
    # PostgreSQL Base
    "Base",
    "engine",
    "async_session_factory",
    "get_session",
    "init_db",
    "close_db",
    # PostgreSQL Models
    "User",
    "Strategy",
    "Order",
    "Alert",
    # PostgreSQL Repositories
    "BaseRepository",
    "UserRepository",
    "StrategyRepository",
    "OrderRepository",
    "AlertRepository",
    # Redis Client
    "get_redis_client",
    "get_redis",
    "create_redis_client",
    "close_redis_client",
    "ping_redis",
    # Redis Keys
    "RedisKeyBuilder",
    "RedisNamespace",
    "redis_keys",
]
