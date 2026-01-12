"""
API 限流器

基于 Redis 的滑动窗口限流实现，支持：
- 用户级限流 (基于 wallet_address)
- IP 级限流 (基于 client IP)
- 可配置的时间窗口和请求次数
"""

import time
from dataclasses import dataclass
from typing import Callable

from fastapi import HTTPException, Request

from app.core.logging import logger
from app.db.redis import get_redis


@dataclass
class RateLimitConfig:
    """限流配置"""

    times: int  # 允许的请求次数
    seconds: int  # 时间窗口 (秒)
    key_prefix: str = "ratelimit"  # Redis key 前缀

    @property
    def window_ms(self) -> int:
        """时间窗口 (毫秒)"""
        return self.seconds * 1000


class RateLimitExceeded(HTTPException):
    """限流超限异常"""

    def __init__(self, retry_after: int = 60):
        super().__init__(
            status_code=429,
            detail=f"请求过于频繁，请 {retry_after} 秒后重试",
            headers={"Retry-After": str(retry_after)},
        )
        self.retry_after = retry_after


async def check_rate_limit(
    key: str,
    config: RateLimitConfig,
) -> tuple[bool, int]:
    """
    检查是否超过限流

    使用 Redis 滑动窗口算法：
    - 使用 Sorted Set 存储请求时间戳
    - 移除过期的时间戳
    - 检查剩余请求数

    Args:
        key: 限流 key (如 user_id 或 IP)
        config: 限流配置

    Returns:
        (是否允许, 剩余请求数)
    """
    redis = get_redis()
    now_ms = int(time.time() * 1000)
    window_start = now_ms - config.window_ms
    redis_key = f"{config.key_prefix}:{key}"

    # Lua 脚本：原子操作
    # 1. 移除过期记录
    # 2. 添加当前请求
    # 3. 获取当前窗口内的请求数
    lua_script = """
    local key = KEYS[1]
    local now = tonumber(ARGV[1])
    local window_start = tonumber(ARGV[2])
    local max_requests = tonumber(ARGV[3])
    local ttl = tonumber(ARGV[4])

    -- 移除过期记录
    redis.call('ZREMRANGEBYSCORE', key, 0, window_start)

    -- 获取当前请求数
    local current = redis.call('ZCARD', key)

    if current < max_requests then
        -- 未超限：添加当前请求
        redis.call('ZADD', key, now, now)
        redis.call('EXPIRE', key, ttl)
        return {1, max_requests - current - 1}
    else
        -- 超限：返回剩余 0
        return {0, 0}
    end
    """

    try:
        result = await redis.eval(
            lua_script,
            1,  # key 数量
            redis_key,  # KEYS[1]
            str(now_ms),  # ARGV[1]
            str(window_start),  # ARGV[2]
            str(config.times),  # ARGV[3]
            str(config.seconds + 10),  # ARGV[4] TTL 多留 10 秒
        )

        allowed = bool(result[0])
        remaining = int(result[1])

        if not allowed:
            logger.warning(
                f"[RateLimit] 超限: key={key}, limit={config.times}/{config.seconds}s"
            )

        return allowed, remaining

    except Exception as e:
        # Redis 错误时放行，避免影响服务
        logger.error(f"[RateLimit] Redis 错误: {e}")
        return True, config.times


def rate_limit(
    times: int = 3,
    seconds: int = 60,
    key_func: Callable[[Request], str] | None = None,
):
    """
    限流装饰器依赖

    用法:
        @router.post("/chat")
        async def chat(
            request: Request,
            _: None = Depends(rate_limit(times=3, seconds=60)),
        ):
            ...

    Args:
        times: 时间窗口内允许的请求次数
        seconds: 时间窗口 (秒)
        key_func: 自定义 key 生成函数，默认使用 IP

    Returns:
        FastAPI 依赖函数
    """
    config = RateLimitConfig(times=times, seconds=seconds)

    async def dependency(request: Request) -> None:
        # 生成限流 key
        if key_func:
            key = key_func(request)
        else:
            # 默认使用 IP
            key = _get_client_ip(request)

        allowed, remaining = await check_rate_limit(key, config)

        # 添加响应头
        request.state.ratelimit_remaining = remaining
        request.state.ratelimit_limit = times
        request.state.ratelimit_reset = seconds

        if not allowed:
            raise RateLimitExceeded(retry_after=seconds)

    return dependency


def _get_client_ip(request: Request) -> str:
    """获取客户端 IP"""
    # 优先从代理头获取
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()

    real_ip = request.headers.get("X-Real-IP")
    if real_ip:
        return real_ip

    # 直连 IP
    if request.client:
        return request.client.host

    return "unknown"


def get_wallet_address(request: Request) -> str:
    """
    从请求中获取钱包地址作为限流 key

    用于按用户限流（需要请求体中有 wallet_address）
    """
    # 注意：这需要在请求体解析后使用
    # 对于 SSE 接口，建议使用 IP 限流
    return getattr(request.state, "wallet_address", _get_client_ip(request))
