"""
Order repository for database operations.

Provides specialized methods for trading order management
including status tracking and various filtering options.
"""

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any, Optional, Sequence

from sqlalchemy import and_, select

from app.db.postgres.models import Order
from app.db.postgres.repositories.base import BaseRepository


class OrderRepository(BaseRepository[Order]):
    """
    Repository for Order model operations.

    Extends BaseRepository with order-specific methods for
    listing, filtering, and status management.
    """

    model = Order

    async def create_order(
        self,
        user_id: uuid.UUID,
        exchange: str,
        symbol: str,
        side: str,
        order_type: str,
        size: Decimal,
        order_id: str,
        strategy_id: Optional[uuid.UUID] = None,
        price: Optional[Decimal] = None,
        status: str = "pending",
    ) -> Order:
        """
        Create a new trading order.

        Args:
            user_id: Owner's UUID.
            exchange: Exchange name (e.g., binance, okx).
            symbol: Trading pair symbol (e.g., BTC/USDT).
            side: Order side (buy, sell).
            order_type: Order type (market, limit).
            size: Order size/quantity.
            order_id: Exchange order ID.
            strategy_id: Optional strategy UUID if order is from a strategy.
            price: Limit price (required for limit orders).
            status: Initial status (default: pending).

        Returns:
            Created Order instance.
        """
        return await self.create(
            user_id=user_id,
            strategy_id=strategy_id,
            exchange=exchange,
            symbol=symbol,
            side=side,
            type=order_type,
            size=size,
            price=price,
            status=status,
            order_id=order_id,
            filled_size=Decimal("0"),
            filled_price=None,
        )

    async def list_by_user(
        self,
        user_id: uuid.UUID,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Order]:
        """
        List all orders for a user.

        Args:
            user_id: Owner's UUID.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Order instances.
        """
        stmt = (
            select(Order)
            .where(Order.user_id == user_id)
            .order_by(Order.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_strategy(
        self,
        strategy_id: uuid.UUID,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Order]:
        """
        List all orders for a strategy.

        Args:
            strategy_id: Strategy UUID.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Order instances.
        """
        stmt = (
            select(Order)
            .where(Order.strategy_id == strategy_id)
            .order_by(Order.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_status(
        self,
        status: str,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Order]:
        """
        List orders by status.

        Args:
            status: Order status (pending, open, filled, cancelled, failed).
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Order instances.
        """
        stmt = (
            select(Order)
            .where(Order.status == status)
            .order_by(Order.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Order.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def update_status(
        self,
        order_internal_id: uuid.UUID,
        status: str,
        filled_size: Optional[Decimal] = None,
        filled_price: Optional[Decimal] = None,
    ) -> Optional[Order]:
        """
        Update order status and fill information.

        Args:
            order_internal_id: Internal Order UUID (not exchange order ID).
            status: New status.
            filled_size: Updated filled quantity.
            filled_price: Updated average fill price.

        Returns:
            Updated Order instance if found, None otherwise.
        """
        update_data: dict[str, Any] = {"status": status}
        if filled_size is not None:
            update_data["filled_size"] = filled_size
        if filled_price is not None:
            update_data["filled_price"] = filled_price
        return await self.update(order_internal_id, **update_data)

    async def get_by_exchange_order_id(
        self,
        exchange: str,
        order_id: str,
    ) -> Optional[Order]:
        """
        Get order by exchange order ID.

        Args:
            exchange: Exchange name.
            order_id: Exchange order ID.

        Returns:
            Order instance if found, None otherwise.
        """
        stmt = select(Order).where(
            and_(Order.exchange == exchange, Order.order_id == order_id)
        )
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_recent_orders(
        self,
        user_id: uuid.UUID,
        hours: int = 24,
        limit: int = 100,
    ) -> Sequence[Order]:
        """
        Get recent orders within a time window.

        Args:
            user_id: Owner's UUID.
            hours: Number of hours to look back.
            limit: Maximum number of records to return.

        Returns:
            List of Order instances.
        """
        cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
        stmt = (
            select(Order)
            .where(Order.user_id == user_id)
            .where(Order.created_at >= cutoff)
            .order_by(Order.created_at.desc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_open_orders(
        self,
        user_id: Optional[uuid.UUID] = None,
        exchange: Optional[str] = None,
        symbol: Optional[str] = None,
    ) -> Sequence[Order]:
        """
        List all open orders with optional filters.

        Args:
            user_id: Optional owner's UUID to filter by.
            exchange: Optional exchange name to filter by.
            symbol: Optional trading pair to filter by.

        Returns:
            List of open Order instances.
        """
        stmt = (
            select(Order)
            .where(Order.status.in_(["pending", "open"]))
            .order_by(Order.created_at.desc())
        )
        if user_id:
            stmt = stmt.where(Order.user_id == user_id)
        if exchange:
            stmt = stmt.where(Order.exchange == exchange)
        if symbol:
            stmt = stmt.where(Order.symbol == symbol)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_exchange_and_symbol(
        self,
        exchange: str,
        symbol: str,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Order]:
        """
        List orders by exchange and symbol.

        Args:
            exchange: Exchange name.
            symbol: Trading pair symbol.
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Order instances.
        """
        stmt = (
            select(Order)
            .where(Order.exchange == exchange)
            .where(Order.symbol == symbol)
            .order_by(Order.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Order.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def count_by_user(self, user_id: uuid.UUID) -> int:
        """
        Count orders for a user.

        Args:
            user_id: Owner's UUID.

        Returns:
            Number of orders.
        """
        return await self.count({"user_id": user_id})

    async def count_by_status(
        self,
        status: str,
        user_id: Optional[uuid.UUID] = None,
    ) -> int:
        """
        Count orders by status.

        Args:
            status: Order status.
            user_id: Optional owner's UUID to filter by.

        Returns:
            Number of orders.
        """
        filters: dict[str, Any] = {"status": status}
        if user_id:
            filters["user_id"] = user_id
        return await self.count(filters)

    async def get_filled_volume(
        self,
        user_id: uuid.UUID,
        exchange: Optional[str] = None,
        symbol: Optional[str] = None,
        hours: Optional[int] = None,
    ) -> Decimal:
        """
        Calculate total filled volume for a user.

        Args:
            user_id: Owner's UUID.
            exchange: Optional exchange name to filter by.
            symbol: Optional trading pair to filter by.
            hours: Optional time window in hours.

        Returns:
            Total filled volume as Decimal.
        """
        stmt = (
            select(Order)
            .where(Order.user_id == user_id)
            .where(Order.status == "filled")
        )
        if exchange:
            stmt = stmt.where(Order.exchange == exchange)
        if symbol:
            stmt = stmt.where(Order.symbol == symbol)
        if hours:
            cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
            stmt = stmt.where(Order.created_at >= cutoff)

        result = await self.session.execute(stmt)
        orders = result.scalars().all()
        return sum((o.filled_size for o in orders), Decimal("0"))
