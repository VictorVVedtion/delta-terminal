"""
Base repository with common CRUD operations.

Provides generic async database operations that can be inherited by specific repositories.
"""

import uuid
from typing import Any, Generic, Optional, Sequence, Type, TypeVar

from sqlalchemy import Select, delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.postgres.base import Base

# Type variable for model class
ModelT = TypeVar("ModelT", bound=Base)


class BaseRepository(Generic[ModelT]):
    """
    Base repository class with common CRUD operations.

    Provides generic async database operations for any SQLAlchemy model.
    All methods are async and use SQLAlchemy 2.0 style queries.

    Attributes:
        model: The SQLAlchemy model class this repository manages.
        session: The async database session.
    """

    model: Type[ModelT]

    def __init__(self, session: AsyncSession) -> None:
        """
        Initialize the repository with a database session.

        Args:
            session: Async SQLAlchemy session.
        """
        self.session = session

    async def get_by_id(self, id: uuid.UUID) -> Optional[ModelT]:
        """
        Get a single record by its ID.

        Args:
            id: The UUID primary key.

        Returns:
            The model instance if found, None otherwise.
        """
        stmt = select(self.model).where(self.model.id == id)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def get_by_ids(self, ids: list[uuid.UUID]) -> Sequence[ModelT]:
        """
        Get multiple records by their IDs.

        Args:
            ids: List of UUID primary keys.

        Returns:
            List of model instances found.
        """
        if not ids:
            return []
        stmt = select(self.model).where(self.model.id.in_(ids))
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def create(self, **kwargs: Any) -> ModelT:
        """
        Create a new record.

        Args:
            **kwargs: Model field values.

        Returns:
            The created model instance.
        """
        instance = self.model(**kwargs)
        self.session.add(instance)
        await self.session.flush()
        await self.session.refresh(instance)
        return instance

    async def create_many(self, items: list[dict[str, Any]]) -> Sequence[ModelT]:
        """
        Create multiple records.

        Args:
            items: List of dictionaries with model field values.

        Returns:
            List of created model instances.
        """
        instances = [self.model(**item) for item in items]
        self.session.add_all(instances)
        await self.session.flush()
        for instance in instances:
            await self.session.refresh(instance)
        return instances

    async def update(
        self,
        id: uuid.UUID,
        **kwargs: Any,
    ) -> Optional[ModelT]:
        """
        Update a record by ID.

        Args:
            id: The UUID primary key.
            **kwargs: Fields to update.

        Returns:
            The updated model instance if found, None otherwise.
        """
        instance = await self.get_by_id(id)
        if instance is None:
            return None

        for key, value in kwargs.items():
            if hasattr(instance, key):
                setattr(instance, key, value)

        await self.session.flush()
        await self.session.refresh(instance)
        return instance

    async def update_many(
        self,
        ids: list[uuid.UUID],
        **kwargs: Any,
    ) -> int:
        """
        Update multiple records by IDs.

        Args:
            ids: List of UUID primary keys.
            **kwargs: Fields to update.

        Returns:
            Number of records updated.
        """
        if not ids:
            return 0
        stmt = (
            update(self.model)
            .where(self.model.id.in_(ids))
            .values(**kwargs)
        )
        result = await self.session.execute(stmt)
        return result.rowcount

    async def delete(self, id: uuid.UUID) -> bool:
        """
        Delete a record by ID.

        Args:
            id: The UUID primary key.

        Returns:
            True if deleted, False if not found.
        """
        stmt = delete(self.model).where(self.model.id == id)
        result = await self.session.execute(stmt)
        return result.rowcount > 0

    async def delete_many(self, ids: list[uuid.UUID]) -> int:
        """
        Delete multiple records by IDs.

        Args:
            ids: List of UUID primary keys.

        Returns:
            Number of records deleted.
        """
        if not ids:
            return 0
        stmt = delete(self.model).where(self.model.id.in_(ids))
        result = await self.session.execute(stmt)
        return result.rowcount

    async def list_all(
        self,
        offset: int = 0,
        limit: int = 100,
        order_by: Optional[str] = None,
        descending: bool = False,
    ) -> Sequence[ModelT]:
        """
        List all records with pagination.

        Args:
            offset: Number of records to skip.
            limit: Maximum number of records to return.
            order_by: Field name to order by.
            descending: If True, order descending.

        Returns:
            List of model instances.
        """
        stmt = self._build_list_query(
            offset=offset,
            limit=limit,
            order_by=order_by,
            descending=descending,
        )
        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def list_by_filter(
        self,
        filters: dict[str, Any],
        offset: int = 0,
        limit: int = 100,
        order_by: Optional[str] = None,
        descending: bool = False,
    ) -> Sequence[ModelT]:
        """
        List records matching filter criteria.

        Args:
            filters: Dictionary of field name to value filters.
            offset: Number of records to skip.
            limit: Maximum number of records to return.
            order_by: Field name to order by.
            descending: If True, order descending.

        Returns:
            List of model instances matching filters.
        """
        stmt = self._build_list_query(
            offset=offset,
            limit=limit,
            order_by=order_by,
            descending=descending,
        )

        # Apply filters
        for key, value in filters.items():
            if hasattr(self.model, key):
                column = getattr(self.model, key)
                if isinstance(value, list):
                    stmt = stmt.where(column.in_(value))
                else:
                    stmt = stmt.where(column == value)

        result = await self.session.execute(stmt)
        return result.scalars().all()

    async def count(self, filters: Optional[dict[str, Any]] = None) -> int:
        """
        Count records, optionally with filters.

        Args:
            filters: Optional dictionary of field name to value filters.

        Returns:
            Number of matching records.
        """
        stmt = select(func.count()).select_from(self.model)

        if filters:
            for key, value in filters.items():
                if hasattr(self.model, key):
                    column = getattr(self.model, key)
                    if isinstance(value, list):
                        stmt = stmt.where(column.in_(value))
                    else:
                        stmt = stmt.where(column == value)

        result = await self.session.execute(stmt)
        return result.scalar_one()

    async def exists(self, id: uuid.UUID) -> bool:
        """
        Check if a record exists by ID.

        Args:
            id: The UUID primary key.

        Returns:
            True if exists, False otherwise.
        """
        stmt = select(func.count()).select_from(self.model).where(self.model.id == id)
        result = await self.session.execute(stmt)
        return result.scalar_one() > 0

    def _build_list_query(
        self,
        offset: int = 0,
        limit: int = 100,
        order_by: Optional[str] = None,
        descending: bool = False,
    ) -> Select[tuple[ModelT]]:
        """
        Build a paginated list query.

        Args:
            offset: Number of records to skip.
            limit: Maximum number of records to return.
            order_by: Field name to order by.
            descending: If True, order descending.

        Returns:
            SQLAlchemy Select statement.
        """
        stmt = select(self.model)

        # Apply ordering
        if order_by and hasattr(self.model, order_by):
            column = getattr(self.model, order_by)
            stmt = stmt.order_by(column.desc() if descending else column.asc())
        elif hasattr(self.model, "created_at"):
            stmt = stmt.order_by(self.model.created_at.desc())

        # Apply pagination
        stmt = stmt.offset(offset).limit(limit)

        return stmt
