"""
Strategy repository for database operations.

Provides specialized methods for trading strategy management
including status updates and filtering by various criteria.
"""

import uuid
from datetime import datetime, timezone
from typing import Any, Optional, Sequence

from sqlalchemy import select

from app.db.postgres.models import Strategy
from app.db.postgres.repositories.base import BaseRepository


class StrategyRepository(BaseRepository[Strategy]):
    """
    Repository for Strategy model operations.

    Extends BaseRepository with strategy-specific methods for
    listing, filtering, and status management.
    """

    model = Strategy

    async def create_strategy(
        self,
        user_id: uuid.UUID,
        name: str,
        strategy_type: str,
        symbol: str,
        config: Optional[dict[str, Any]] = None,
        status: str = "draft",
    ) -> Strategy:
        """
        Create a new trading strategy.

        Args:
            user_id: Owner's UUID.
            name: Strategy display name.
            strategy_type: Strategy type (grid, rsi_reversal, trend_following, dca, scalping).
            symbol: Trading pair symbol (e.g., BTC/USDT).
            config: Strategy parameters and configuration.
            status: Initial status (default: draft).

        Returns:
            Created Strategy instance.
        """
        return await self.create(
            user_id=user_id,
            name=name,
            type=strategy_type,
            symbol=symbol,
            config=config or {},
            status=status,
        )

    async def list_by_user(
        self,
        user_id: uuid.UUID,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Strategy]:
        """
        List all strategies owned by a user.

        Args:
            user_id: Owner's UUID.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Strategy instances.
        """
        stmt = (
            select(Strategy)
            .where(Strategy.user_id == user_id)
            .order_by(Strategy.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_status(
        self,
        status: str,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Strategy]:
        """
        List strategies by status.

        Args:
            status: Strategy status (draft, active, paused, stopped).
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Strategy instances.
        """
        stmt = (
            select(Strategy)
            .where(Strategy.status == status)
            .order_by(Strategy.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_user_and_status(
        self,
        user_id: uuid.UUID,
        status: str,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Strategy]:
        """
        List strategies by user and status.

        Args:
            user_id: Owner's UUID.
            status: Strategy status.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Strategy instances.
        """
        stmt = (
            select(Strategy)
            .where(Strategy.user_id == user_id)
            .where(Strategy.status == status)
            .order_by(Strategy.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_active_strategies(
        self,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Strategy]:
        """
        Get all active strategies, optionally filtered by user.

        Args:
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of active Strategy instances.
        """
        stmt = (
            select(Strategy)
            .where(Strategy.status == "active")
            .order_by(Strategy.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Strategy.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def update_status(
        self,
        strategy_id: uuid.UUID,
        status: str,
    ) -> Optional[Strategy]:
        """
        Update strategy status.

        Args:
            strategy_id: Strategy UUID.
            status: New status (draft, active, paused, stopped).

        Returns:
            Updated Strategy instance if found, None otherwise.
        """
        return await self.update(strategy_id, status=status)

    async def update_config(
        self,
        strategy_id: uuid.UUID,
        config: dict[str, Any],
        merge: bool = True,
    ) -> Optional[Strategy]:
        """
        Update strategy configuration.

        Args:
            strategy_id: Strategy UUID.
            config: New configuration dictionary.
            merge: If True, merge with existing config.
                   If False, replace entirely.

        Returns:
            Updated Strategy instance if found, None otherwise.
        """
        if merge:
            strategy = await self.get_by_id(strategy_id)
            if strategy is None:
                return None
            merged = {**strategy.config, **config}
            return await self.update(strategy_id, config=merged)
        return await self.update(strategy_id, config=config)

    async def list_by_symbol(
        self,
        symbol: str,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Strategy]:
        """
        List strategies for a specific trading symbol.

        Args:
            symbol: Trading pair symbol (e.g., BTC/USDT).
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Strategy instances.
        """
        stmt = (
            select(Strategy)
            .where(Strategy.symbol == symbol)
            .order_by(Strategy.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Strategy.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_type(
        self,
        strategy_type: str,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Strategy]:
        """
        List strategies by type.

        Args:
            strategy_type: Strategy type (grid, rsi_reversal, etc.).
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Strategy instances.
        """
        stmt = (
            select(Strategy)
            .where(Strategy.type == strategy_type)
            .order_by(Strategy.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Strategy.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def count_by_user(self, user_id: uuid.UUID) -> int:
        """
        Count strategies owned by a user.

        Args:
            user_id: Owner's UUID.

        Returns:
            Number of strategies.
        """
        return await self.count({"user_id": user_id})

    async def count_active(self, user_id: Optional[uuid.UUID] = None) -> int:
        """
        Count active strategies.

        Args:
            user_id: Optional owner's UUID to filter by.

        Returns:
            Number of active strategies.
        """
        filters: dict[str, Any] = {"status": "active"}
        if user_id:
            filters["user_id"] = user_id
        return await self.count(filters)
