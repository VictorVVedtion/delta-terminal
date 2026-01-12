"""
SQLAlchemy ORM models for Delta Terminal.

Defines all database tables using SQLAlchemy 2.0 declarative syntax.
All models use UUID primary keys and UTC timezone-aware timestamps.
"""

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    Uuid,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.postgres.base import Base


def utc_now() -> datetime:
    """Return current UTC timestamp with timezone info."""
    return datetime.now(timezone.utc)


class User(Base):
    """
    User account model.

    Stores user information, wallet addresses, and encrypted API keys.
    """

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    wallet_address: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )
    nickname: Mapped[Optional[str]] = mapped_column(
        String(100),
        nullable=True,
    )
    api_keys: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        comment="Encrypted API keys for exchanges",
    )
    preferences: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        comment="User preferences and settings",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    # Relationships
    strategies: Mapped[list["Strategy"]] = relationship(
        "Strategy",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    orders: Mapped[list["Order"]] = relationship(
        "Order",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    alerts: Mapped[list["Alert"]] = relationship(
        "Alert",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    def __repr__(self) -> str:
        return f"<User(id={self.id}, wallet_address={self.wallet_address})>"


class Strategy(Base):
    """
    Trading strategy model.

    Stores strategy configuration, parameters, and status.
    """

    __tablename__ = "strategies"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        comment="Strategy type: grid, rsi_reversal, trend_following, dca, scalping",
    )
    symbol: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True,
        comment="Trading pair symbol (e.g., BTC/USDT)",
    )
    config: Mapped[dict[str, Any]] = mapped_column(
        JSONB,
        nullable=False,
        default=dict,
        comment="Strategy parameters and configuration",
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="draft",
        index=True,
        comment="Status: draft, active, paused, stopped",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        back_populates="strategies",
    )
    orders: Mapped[list["Order"]] = relationship(
        "Order",
        back_populates="strategy",
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    # Indexes
    __table_args__ = (
        Index("ix_strategies_user_status", "user_id", "status"),
        Index("ix_strategies_type_symbol", "type", "symbol"),
    )

    def __repr__(self) -> str:
        return f"<Strategy(id={self.id}, name={self.name}, type={self.type})>"


class Order(Base):
    """
    Trading order model.

    Stores order details, execution status, and fill information.
    """

    __tablename__ = "orders"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    strategy_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("strategies.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    exchange: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True,
        comment="Exchange name (e.g., binance, okx)",
    )
    symbol: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True,
        comment="Trading pair symbol (e.g., BTC/USDT)",
    )
    side: Mapped[str] = mapped_column(
        String(10),
        nullable=False,
        comment="Order side: buy, sell",
    )
    type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        comment="Order type: market, limit",
    )
    size: Mapped[Decimal] = mapped_column(
        Numeric(precision=30, scale=10),
        nullable=False,
        comment="Order size/quantity",
    )
    price: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(precision=30, scale=10),
        nullable=True,
        comment="Limit price (null for market orders)",
    )
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending",
        index=True,
        comment="Status: pending, open, filled, cancelled, failed",
    )
    order_id: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        index=True,
        comment="Exchange order ID",
    )
    filled_size: Mapped[Decimal] = mapped_column(
        Numeric(precision=30, scale=10),
        nullable=False,
        default=Decimal("0"),
        comment="Filled quantity",
    )
    filled_price: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(precision=30, scale=10),
        nullable=True,
        comment="Average fill price",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )

    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        back_populates="orders",
    )
    strategy: Mapped[Optional["Strategy"]] = relationship(
        "Strategy",
        back_populates="orders",
    )

    # Indexes
    __table_args__ = (
        Index("ix_orders_user_status", "user_id", "status"),
        Index("ix_orders_exchange_symbol", "exchange", "symbol"),
        Index("ix_orders_created_at", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<Order(id={self.id}, order_id={self.order_id}, status={self.status})>"


class Alert(Base):
    """
    Risk alert model.

    Stores risk alerts and notifications for users.
    """

    __tablename__ = "alerts"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True,
        comment="Alert type: risk_limit, drawdown, position_size, leverage",
    )
    level: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        index=True,
        comment="Alert level: info, warning, critical",
    )
    message: Mapped[str] = mapped_column(
        Text,
        nullable=False,
        comment="Alert message content",
    )
    acknowledged: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
    )
    acknowledged_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Relationships
    user: Mapped["User"] = relationship(
        "User",
        back_populates="alerts",
    )

    # Indexes
    __table_args__ = (
        Index("ix_alerts_user_acknowledged", "user_id", "acknowledged"),
        Index("ix_alerts_level_created", "level", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<Alert(id={self.id}, type={self.type}, level={self.level})>"
