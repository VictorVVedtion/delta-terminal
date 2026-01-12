"""
JWT 令牌模块

仅提供 token 解码功能，token 由外部服务 (user-service) 签发。
"""

import jwt

from app.config.settings import settings


def decode_token(token: str) -> dict:
    """
    解码 JWT 令牌

    Args:
        token: JWT 令牌字符串

    Returns:
        dict: 令牌 payload, 包含 wallet_address、exp 等字段

    Raises:
        jwt.PyJWTError: 令牌无效或已过期
    """
    return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
