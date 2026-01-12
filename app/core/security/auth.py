"""
JWT 认证中间件

参考 Go 版本的 JWT 认证中间件，仅验证 token 真实性并提取 wallet_address。
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Optional

import jwt
from fastapi import Depends, HTTPException, Request, status

from app.core.logging import logger
from app.core.security.jwt import decode_token
from app.utils.timezone import tz

# ============ JWT Claims 数据结构 ============


@dataclass
class JWTClaims:
    """JWT 令牌中的用户信息"""

    wallet_address: str  # 钱包地址 (统一用户标识)
    exp: Optional[datetime] = None  # 过期时间


# ============ 令牌获取 ============


ACCESS_TOKEN_COOKIE_NAME = "access_token"


async def get_token_from_cookie(request: Request) -> Optional[str]:
    """从 Cookie 获取令牌"""
    return request.cookies.get(ACCESS_TOKEN_COOKIE_NAME)


async def get_token_from_header(request: Request) -> Optional[str]:
    """从 Authorization 头获取令牌 (支持 Bearer)"""
    auth = request.headers.get("Authorization")
    if not auth:
        return None

    # 检查 Bearer 前缀
    if auth.startswith("Bearer "):
        return auth[7:]  # len("Bearer ") = 7

    return None


async def get_token(request: Request) -> Optional[str]:
    """获取令牌 (优先 Cookie，其次 Header)"""
    return await get_token_from_cookie(request) or await get_token_from_header(request)


# ============ JWT 认证依赖 ============


async def get_current_user(
    request: Request,
    token: Optional[str] = Depends(get_token),
) -> JWTClaims:
    """
    获取当前用户 (仅验证 JWT token)

    类似 Go 版本的 JWTAuth 中间件：
    - 从 Cookie 或 Authorization 头获取 token
    - 验证 token 的签名和有效期
    - 提取 wallet_address 作为用户标识

    Raises:
        HTTPException 401: token 缺失或无效
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Missing authentication token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if not token:
        raise credentials_exception

    try:
        # 验证并解码 token
        payload = decode_token(token)

        # 提取 wallet_address (统一用户标识)
        wallet_address = payload.get("wallet_address")
        if not wallet_address:
            logger.warning(
                "JWT validation failed: missing wallet_address",
                extra={"ip": request.client.host if request.client else "unknown"},
            )
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token",
                headers={"WWW-Authenticate": "Bearer"},
            )

        # 检查过期时间
        exp_timestamp = payload.get("exp")
        if exp_timestamp and tz.now_naive() > datetime.fromtimestamp(exp_timestamp):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired token",
                headers={"WWW-Authenticate": "Bearer"},
            )

        return JWTClaims(
            wallet_address=wallet_address,
            exp=datetime.fromtimestamp(exp_timestamp) if exp_timestamp else None,
        )

    except jwt.PyJWTError as e:
        logger.warning(
            f"JWT validation failed: {e}",
            extra={"ip": request.client.host if request.client else "unknown"},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ============ 可选认证依赖 ============


async def get_current_user_optional(
    request: Request,
    token: Optional[str] = Depends(get_token),
) -> Optional[JWTClaims]:
    """
    可选的用户认证

    如果提供了有效 token 则返回用户信息，否则返回 None。
    适用于部分 API 需要区分匿名/登录用户的场景。
    """
    if not token:
        return None

    try:
        return await get_current_user(request, token)
    except HTTPException:
        return None


# ============ WebSocket 认证 ============


async def get_current_user_from_token(token: str) -> Optional[JWTClaims]:
    """
    从令牌获取用户 (用于 WebSocket 等场景)

    Returns:
        JWTClaims: 用户信息，如果 token 无效则返回 None
    """
    try:
        payload = decode_token(token)

        wallet_address = payload.get("wallet_address")
        if not wallet_address:
            return None

        exp = payload.get("exp")
        if exp and tz.now_naive() > datetime.fromtimestamp(exp):
            return None

        return JWTClaims(
            wallet_address=wallet_address,
            exp=datetime.fromtimestamp(exp) if exp else None,
        )

    except jwt.PyJWTError:
        return None
    except Exception as e:
        logger.error(f"从令牌获取用户失败: {e}")
        return None
