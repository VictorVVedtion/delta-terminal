"""
User repository for database operations.

Provides specialized methods for user data management including
wallet address lookup and encrypted API key storage.
"""

import uuid
from typing import Any, Optional

from sqlalchemy import select

from app.db.postgres.models import User
from app.db.postgres.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    """
    Repository for User model operations.

    Extends BaseRepository with user-specific methods for
    wallet address lookup, preferences management, and API key storage.
    """

    model = User

    async def get_by_wallet_address(self, wallet_address: str) -> Optional[User]:
        """
        Get user by wallet address.

        Args:
            wallet_address: The user's wallet address.

        Returns:
            User instance if found, None otherwise.
        """
        stmt = select(User).where(User.wallet_address == wallet_address)
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create_user(
        self,
        wallet_address: str,
        nickname: Optional[str] = None,
        preferences: Optional[dict[str, Any]] = None,
    ) -> User:
        """
        Create a new user.

        Args:
            wallet_address: The user's wallet address (must be unique).
            nickname: Optional display name.
            preferences: Optional user preferences.

        Returns:
            Created User instance.
        """
        return await self.create(
            wallet_address=wallet_address,
            nickname=nickname,
            preferences=preferences or {},
            api_keys={},
        )

    async def update_nickname(
        self,
        user_id: uuid.UUID,
        nickname: str,
    ) -> Optional[User]:
        """
        Update user's nickname.

        Args:
            user_id: The user's UUID.
            nickname: New nickname.

        Returns:
            Updated User instance if found, None otherwise.
        """
        return await self.update(user_id, nickname=nickname)

    async def update_preferences(
        self,
        user_id: uuid.UUID,
        preferences: dict[str, Any],
        merge: bool = True,
    ) -> Optional[User]:
        """
        Update user preferences.

        Args:
            user_id: The user's UUID.
            preferences: New preferences dictionary.
            merge: If True, merge with existing preferences.
                   If False, replace entirely.

        Returns:
            Updated User instance if found, None otherwise.
        """
        if merge:
            user = await self.get_by_id(user_id)
            if user is None:
                return None
            merged = {**user.preferences, **preferences}
            return await self.update(user_id, preferences=merged)
        return await self.update(user_id, preferences=preferences)

    async def store_api_key(
        self,
        user_id: uuid.UUID,
        exchange: str,
        api_key: str,
        api_secret: str,
        passphrase: Optional[str] = None,
    ) -> Optional[User]:
        """
        Store encrypted API key for an exchange.

        Note: The actual encryption should be handled by a separate
        encryption service before calling this method. This method
        stores the already-encrypted values.

        Args:
            user_id: The user's UUID.
            exchange: Exchange identifier (e.g., 'binance', 'okx').
            api_key: Encrypted API key.
            api_secret: Encrypted API secret.
            passphrase: Encrypted passphrase (required for some exchanges).

        Returns:
            Updated User instance if found, None otherwise.
        """
        user = await self.get_by_id(user_id)
        if user is None:
            return None

        api_keys = dict(user.api_keys)
        api_keys[exchange] = {
            "api_key": api_key,
            "api_secret": api_secret,
        }
        if passphrase:
            api_keys[exchange]["passphrase"] = passphrase

        return await self.update(user_id, api_keys=api_keys)

    async def remove_api_key(
        self,
        user_id: uuid.UUID,
        exchange: str,
    ) -> Optional[User]:
        """
        Remove API key for an exchange.

        Args:
            user_id: The user's UUID.
            exchange: Exchange identifier to remove.

        Returns:
            Updated User instance if found, None otherwise.
        """
        user = await self.get_by_id(user_id)
        if user is None:
            return None

        api_keys = dict(user.api_keys)
        if exchange in api_keys:
            del api_keys[exchange]
            return await self.update(user_id, api_keys=api_keys)
        return user

    async def get_api_key(
        self,
        user_id: uuid.UUID,
        exchange: str,
    ) -> Optional[dict[str, str]]:
        """
        Get encrypted API key for an exchange.

        Args:
            user_id: The user's UUID.
            exchange: Exchange identifier.

        Returns:
            Dictionary with encrypted credentials if found, None otherwise.
        """
        user = await self.get_by_id(user_id)
        if user is None:
            return None
        return user.api_keys.get(exchange)

    async def list_exchanges(self, user_id: uuid.UUID) -> list[str]:
        """
        List exchanges with stored API keys.

        Args:
            user_id: The user's UUID.

        Returns:
            List of exchange identifiers.
        """
        user = await self.get_by_id(user_id)
        if user is None:
            return []
        return list(user.api_keys.keys())

    async def wallet_exists(self, wallet_address: str) -> bool:
        """
        Check if a wallet address is already registered.

        Args:
            wallet_address: The wallet address to check.

        Returns:
            True if wallet exists, False otherwise.
        """
        user = await self.get_by_wallet_address(wallet_address)
        return user is not None
