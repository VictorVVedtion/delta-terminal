"""Health Check API

健康检查端点 - 用于服务监控和 Kubernetes 探针

端点:
- /health: 基本健康检查 (liveness)
- /ready: 就绪检查 (readiness)
- /metrics: 基础指标 (可选)
"""

from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(tags=["Health"])


# =============================================================================
# 响应模型
# =============================================================================


class HealthResponse(BaseModel):
    """健康检查响应"""

    status: str = Field(description="健康状态 (healthy, unhealthy, degraded)")
    version: str = Field(description="应用版本")
    timestamp: str = Field(description="检查时间")


class ComponentStatus(BaseModel):
    """组件状态"""

    name: str = Field(description="组件名称")
    status: str = Field(description="组件状态")
    latency_ms: Optional[float] = Field(default=None, description="响应延迟 (毫秒)")
    message: Optional[str] = Field(default=None, description="状态消息")


class ReadinessResponse(BaseModel):
    """就绪检查响应"""

    status: str = Field(description="就绪状态")
    timestamp: str = Field(description="检查时间")
    components: list[ComponentStatus] = Field(
        default_factory=list,
        description="组件状态列表",
    )


class MetricsResponse(BaseModel):
    """指标响应"""

    uptime_seconds: float = Field(description="运行时间 (秒)")
    request_count: int = Field(description="请求总数")
    active_sessions: int = Field(description="活跃会话数")
    active_strategies: int = Field(description="运行中策略数")
    memory_usage_mb: float = Field(description="内存使用 (MB)")
    cpu_usage_percent: float = Field(description="CPU 使用率 (%)")


# =============================================================================
# 配置 (临时，后续移至 core/config)
# =============================================================================


class Settings:
    """临时配置类"""

    APP_VERSION: str = "0.1.0"
    APP_NAME: str = "Delta Terminal"
    ENV: str = "development"


settings = Settings()

# 启动时间
_start_time = datetime.now()


# =============================================================================
# 路由端点
# =============================================================================


@router.get("/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """
    基本健康检查 (Liveness Probe)

    用于 Kubernetes liveness probe，检查服务是否存活。
    仅检查服务本身是否可响应，不检查依赖项。

    返回:
    - status: "healthy" 表示服务正常
    - version: 应用版本号
    - timestamp: 检查时间
    """
    return HealthResponse(
        status="healthy",
        version=settings.APP_VERSION,
        timestamp=datetime.now().isoformat(),
    )


@router.get("/ready", response_model=ReadinessResponse)
async def readiness_check() -> ReadinessResponse:
    """
    就绪检查 (Readiness Probe)

    用于 Kubernetes readiness probe，检查服务是否可以接收流量。
    检查所有关键依赖项的连接状态。

    检查项:
    - Redis: 缓存和会话存储
    - PostgreSQL: 主数据库
    - Exchange API: 交易所连接 (可选)
    - LLM API: AI 服务连接 (可选)

    返回:
    - status: "ready" 或 "not_ready"
    - components: 各组件状态列表
    """
    components: list[ComponentStatus] = []
    all_healthy = True

    # 检查 Redis
    redis_status = await _check_redis()
    components.append(redis_status)
    if redis_status.status != "healthy":
        all_healthy = False

    # 检查 PostgreSQL
    db_status = await _check_database()
    components.append(db_status)
    if db_status.status != "healthy":
        all_healthy = False

    # 检查交易所 API (非关键)
    exchange_status = await _check_exchange_api()
    components.append(exchange_status)

    # 检查 LLM API (非关键)
    llm_status = await _check_llm_api()
    components.append(llm_status)

    return ReadinessResponse(
        status="ready" if all_healthy else "not_ready",
        timestamp=datetime.now().isoformat(),
        components=components,
    )


@router.get("/metrics", response_model=MetricsResponse)
async def get_metrics() -> MetricsResponse:
    """
    获取基础指标

    返回服务运行指标，用于监控和告警。

    指标:
    - uptime_seconds: 服务运行时间
    - request_count: 处理的请求总数
    - active_sessions: 当前活跃会话数
    - active_strategies: 当前运行中的策略数
    - memory_usage_mb: 内存使用量
    - cpu_usage_percent: CPU 使用率
    """
    import os
    import resource

    # 计算运行时间
    uptime = (datetime.now() - _start_time).total_seconds()

    # 获取内存使用
    rusage = resource.getrusage(resource.RUSAGE_SELF)
    memory_mb = rusage.ru_maxrss / 1024  # macOS 返回 bytes, Linux 返回 KB

    # TODO: 实现真实指标收集
    return MetricsResponse(
        uptime_seconds=uptime,
        request_count=0,  # TODO: 实现请求计数
        active_sessions=0,  # TODO: 实现会话计数
        active_strategies=0,  # TODO: 实现策略计数
        memory_usage_mb=memory_mb,
        cpu_usage_percent=0.0,  # TODO: 实现 CPU 监控
    )


@router.get("/info")
async def get_info() -> dict[str, Any]:
    """
    获取服务信息

    返回服务的详细信息，用于调试和监控。
    """
    import platform
    import sys

    return {
        "app": {
            "name": settings.APP_NAME,
            "version": settings.APP_VERSION,
            "environment": settings.ENV,
        },
        "runtime": {
            "python_version": sys.version,
            "platform": platform.platform(),
            "architecture": platform.machine(),
        },
        "startup_time": _start_time.isoformat(),
    }


# =============================================================================
# 内部检查函数
# =============================================================================


async def _check_redis() -> ComponentStatus:
    """检查 Redis 连接"""
    import time

    start = time.time()

    try:
        # TODO: 实现真实的 Redis 连接检查
        # redis = get_redis_client()
        # await redis.ping()
        latency = (time.time() - start) * 1000

        return ComponentStatus(
            name="redis",
            status="healthy",
            latency_ms=latency,
            message="Connection OK (mock)",
        )
    except Exception as e:
        return ComponentStatus(
            name="redis",
            status="unhealthy",
            message=str(e),
        )


async def _check_database() -> ComponentStatus:
    """检查数据库连接"""
    import time

    start = time.time()

    try:
        # TODO: 实现真实的数据库连接检查
        # async with get_db_session() as session:
        #     await session.execute(text("SELECT 1"))
        latency = (time.time() - start) * 1000

        return ComponentStatus(
            name="postgresql",
            status="healthy",
            latency_ms=latency,
            message="Connection OK (mock)",
        )
    except Exception as e:
        return ComponentStatus(
            name="postgresql",
            status="unhealthy",
            message=str(e),
        )


async def _check_exchange_api() -> ComponentStatus:
    """检查交易所 API"""
    import time

    start = time.time()

    try:
        # TODO: 实现真实的交易所 API 检查
        latency = (time.time() - start) * 1000

        return ComponentStatus(
            name="exchange_api",
            status="healthy",
            latency_ms=latency,
            message="API accessible (mock)",
        )
    except Exception as e:
        return ComponentStatus(
            name="exchange_api",
            status="degraded",
            message=str(e),
        )


async def _check_llm_api() -> ComponentStatus:
    """检查 LLM API"""
    import time

    start = time.time()

    try:
        # TODO: 实现真实的 LLM API 检查
        latency = (time.time() - start) * 1000

        return ComponentStatus(
            name="llm_api",
            status="healthy",
            latency_ms=latency,
            message="API accessible (mock)",
        )
    except Exception as e:
        return ComponentStatus(
            name="llm_api",
            status="degraded",
            message=str(e),
        )
