"""
PostgreSQL Database Module.

Provides database models, session management, and repository classes
for async PostgreSQL operations using SQLAlchemy 2.0 and asyncpg.
"""

from app.db.postgres.base import (
    Base,
    async_session_factory,
    close_db,
    engine,
    get_session,
    init_db,
)
from app.db.postgres.models import (
    Alert,
    Order,
    Strategy,
    User,
)
from app.db.postgres.repositories import (
    AlertRepository,
    BaseRepository,
    OrderRepository,
    StrategyRepository,
    UserRepository,
)

__all__ = [
    # Base
    "Base",
    "engine",
    "async_session_factory",
    "get_session",
    "init_db",
    "close_db",
    # Models
    "User",
    "Strategy",
    "Order",
    "Alert",
    # Repositories
    "BaseRepository",
    "UserRepository",
    "StrategyRepository",
    "OrderRepository",
    "AlertRepository",
]
