"""
Alert repository for database operations.

Provides specialized methods for risk alert management
including acknowledgment tracking and filtering by level.
"""

import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional, Sequence

from sqlalchemy import select

from app.db.postgres.models import Alert
from app.db.postgres.repositories.base import BaseRepository


class AlertRepository(BaseRepository[Alert]):
    """
    Repository for Alert model operations.

    Extends BaseRepository with alert-specific methods for
    listing, filtering, and acknowledgment management.
    """

    model = Alert

    async def create_alert(
        self,
        user_id: uuid.UUID,
        alert_type: str,
        level: str,
        message: str,
    ) -> Alert:
        """
        Create a new risk alert.

        Args:
            user_id: Owner's UUID.
            alert_type: Alert type (risk_limit, drawdown, position_size, leverage).
            level: Alert level (info, warning, critical).
            message: Alert message content.

        Returns:
            Created Alert instance.
        """
        return await self.create(
            user_id=user_id,
            type=alert_type,
            level=level,
            message=message,
            acknowledged=False,
        )

    async def list_by_user(
        self,
        user_id: uuid.UUID,
        acknowledged: Optional[bool] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Alert]:
        """
        List alerts for a user.

        Args:
            user_id: Owner's UUID.
            acknowledged: Optional filter for acknowledgment status.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Alert instances.
        """
        stmt = (
            select(Alert)
            .where(Alert.user_id == user_id)
            .order_by(Alert.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if acknowledged is not None:
            stmt = stmt.where(Alert.acknowledged == acknowledged)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_unacknowledged(
        self,
        user_id: uuid.UUID,
        level: Optional[str] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Alert]:
        """
        List unacknowledged alerts for a user.

        Args:
            user_id: Owner's UUID.
            level: Optional alert level filter.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of unacknowledged Alert instances.
        """
        stmt = (
            select(Alert)
            .where(Alert.user_id == user_id)
            .where(Alert.acknowledged == False)  # noqa: E712
            .order_by(Alert.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if level:
            stmt = stmt.where(Alert.level == level)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_level(
        self,
        level: str,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Alert]:
        """
        List alerts by level.

        Args:
            level: Alert level (info, warning, critical).
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Alert instances.
        """
        stmt = (
            select(Alert)
            .where(Alert.level == level)
            .order_by(Alert.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Alert.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_type(
        self,
        alert_type: str,
        user_id: Optional[uuid.UUID] = None,
        offset: int = 0,
        limit: int = 100,
    ) -> Sequence[Alert]:
        """
        List alerts by type.

        Args:
            alert_type: Alert type (risk_limit, drawdown, position_size, leverage).
            user_id: Optional owner's UUID to filter by.
            offset: Number of records to skip.
            limit: Maximum number of records to return.

        Returns:
            List of Alert instances.
        """
        stmt = (
            select(Alert)
            .where(Alert.type == alert_type)
            .order_by(Alert.created_at.desc())
            .offset(offset)
            .limit(limit)
        )
        if user_id:
            stmt = stmt.where(Alert.user_id == user_id)
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def acknowledge(self, alert_id: uuid.UUID) -> Optional[Alert]:
        """
        Acknowledge an alert.

        Args:
            alert_id: Alert UUID.

        Returns:
            Updated Alert instance if found, None otherwise.
        """
        return await self.update(
            alert_id,
            acknowledged=True,
            acknowledged_at=datetime.now(timezone.utc),
        )

    async def acknowledge_all(self, user_id: uuid.UUID) -> int:
        """
        Acknowledge all unacknowledged alerts for a user.

        Args:
            user_id: Owner's UUID.

        Returns:
            Number of alerts acknowledged.
        """
        alerts = await self.list_unacknowledged(user_id, limit=1000)
        if not alerts:
            return 0

        alert_ids = [a.id for a in alerts]
        return await self.update_many(
            alert_ids,
            acknowledged=True,
            acknowledged_at=datetime.now(timezone.utc),
        )

    async def get_critical_alerts(
        self,
        user_id: uuid.UUID,
        unacknowledged_only: bool = True,
    ) -> Sequence[Alert]:
        """
        Get critical alerts for a user.

        Args:
            user_id: Owner's UUID.
            unacknowledged_only: If True, only return unacknowledged alerts.

        Returns:
            List of critical Alert instances.
        """
        stmt = (
            select(Alert)
            .where(Alert.user_id == user_id)
            .where(Alert.level == "critical")
            .order_by(Alert.created_at.desc())
        )
        if unacknowledged_only:
            stmt = stmt.where(Alert.acknowledged == False)  # noqa: E712
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def get_recent_alerts(
        self,
        user_id: uuid.UUID,
        hours: int = 24,
        limit: int = 100,
    ) -> Sequence[Alert]:
        """
        Get recent alerts within a time window.

        Args:
            user_id: Owner's UUID.
            hours: Number of hours to look back.
            limit: Maximum number of records to return.

        Returns:
            List of Alert instances.
        """
        cutoff = datetime.now(timezone.utc) - timedelta(hours=hours)
        stmt = (
            select(Alert)
            .where(Alert.user_id == user_id)
            .where(Alert.created_at >= cutoff)
            .order_by(Alert.created_at.desc())
            .limit(limit)
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def count_by_user(
        self,
        user_id: uuid.UUID,
        acknowledged: Optional[bool] = None,
    ) -> int:
        """
        Count alerts for a user.

        Args:
            user_id: Owner's UUID.
            acknowledged: Optional filter for acknowledgment status.

        Returns:
            Number of alerts.
        """
        filters: dict[str, Any] = {"user_id": user_id}
        if acknowledged is not None:
            filters["acknowledged"] = acknowledged
        return await self.count(filters)

    async def count_critical_unacknowledged(self, user_id: uuid.UUID) -> int:
        """
        Count unacknowledged critical alerts for a user.

        Args:
            user_id: Owner's UUID.

        Returns:
            Number of unacknowledged critical alerts.
        """
        return await self.count({
            "user_id": user_id,
            "level": "critical",
            "acknowledged": False,
        })

    async def delete_old_acknowledged(
        self,
        days: int = 30,
    ) -> int:
        """
        Delete old acknowledged alerts.

        Args:
            days: Number of days to keep acknowledged alerts.

        Returns:
            Number of alerts deleted.
        """
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)

        # Find old acknowledged alerts
        stmt = (
            select(Alert)
            .where(Alert.acknowledged == True)  # noqa: E712
            .where(Alert.acknowledged_at < cutoff)
        )
        result = await self.session.execute(stmt)
        alerts = result.scalars().all()

        if not alerts:
            return 0

        alert_ids = [a.id for a in alerts]
        return await self.delete_many(alert_ids)
