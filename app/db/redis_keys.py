"""
Redis Key 管理器

统一管理 Redis key 的命名规范，提供类型安全的 key 生成方法。

Key 命名规范:
    {prefix}:{namespace}:{resource_type}:{identifier}

Example:
    riverbit:agent:session:sess-123
    riverbit:agent:history:sess-123
    riverbit:user:profile:0x123...
"""

from enum import Enum
from typing import Final


class RedisNamespace(str, Enum):
    """Redis 命名空间枚举"""

    AGENT = "agent"
    USER = "user"
    CACHE = "cache"
    RATE_LIMIT = "ratelimit"


class RedisKeyBuilder:
    """
    Redis Key 构建器

    提供类型安全的 key 生成方法，确保 key 命名的一致性。

    Example:
        keys = RedisKeyBuilder()
        session_key = keys.agent_session("sess-123")
        # => "riverbit:agent:session:sess-123"
    """

    PREFIX: Final[str] = "riverbit"
    SEPARATOR: Final[str] = ":"

    # Key 过期时间常量 (秒)
    SESSION_TTL: Final[int] = 3600  # 1 小时
    HISTORY_TTL: Final[int] = 3600  # 1 小时 (与会话同步过期)
    TASK_STATE_TTL: Final[int] = 1800  # 30 分钟 (任务状态超时)
    CACHE_TTL: Final[int] = 3600  # 1 小时

    def _build_key(self, namespace: RedisNamespace, *parts: str) -> str:
        """
        构建 Redis key

        Args:
            namespace: 命名空间
            *parts: key 的各个部分

        Returns:
            完整的 Redis key
        """
        return self.SEPARATOR.join([self.PREFIX, namespace.value, *parts])

    # ============ Agent 相关 Keys ============

    def agent_session(self, session_id: str) -> str:
        """
        Agent 会话状态 key

        存储内容: 会话元数据 (JSON)
        TTL: 1 小时

        Args:
            session_id: 会话 ID

        Returns:
            Redis key
        """
        return self._build_key(RedisNamespace.AGENT, "session", session_id)

    def agent_history(self, session_id: str) -> str:
        """
        Agent 对话历史 key

        存储内容: 消息列表 (Redis List)
        TTL: 1 小时

        Args:
            session_id: 会话 ID

        Returns:
            Redis key
        """
        return self._build_key(RedisNamespace.AGENT, "history", session_id)

    def agent_context(self, session_id: str) -> str:
        """
        Agent 上下文数据 key

        存储内容: 收集到的参数/上下文 (JSON)
        TTL: 1 小时

        Args:
            session_id: 会话 ID

        Returns:
            Redis key
        """
        return self._build_key(RedisNamespace.AGENT, "context", session_id)

    def agent_lock(self, session_id: str) -> str:
        """
        Agent 会话锁 key

        用于防止并发处理同一会话
        TTL: 30 秒 (自动释放)

        Args:
            session_id: 会话 ID

        Returns:
            Redis key
        """
        return self._build_key(RedisNamespace.AGENT, "lock", session_id)

    def agent_task_state(self, session_id: str) -> str:
        """
        Agent 任务状态 key

        存储内容: 当前任务的状态 (JSON)
        - intent: 用户意图
        - collected_params: 已收集的参数
        - missing_params: 缺失的参数
        - tool_results: 工具调用结果
        TTL: 30 分钟

        Args:
            session_id: 会话 ID

        Returns:
            Redis key
        """
        return self._build_key(RedisNamespace.AGENT, "task", session_id)

    # ============ User 相关 Keys ============

    def user_sessions(self, wallet_address: str) -> str:
        """
        用户的所有会话列表 key

        存储内容: session_id 集合 (Redis Set)

        Args:
            wallet_address: 用户钱包地址

        Returns:
            Redis key
        """
        return self._build_key(RedisNamespace.USER, "sessions", wallet_address)

    # ============ 通用方法 ============

    def pattern(self, namespace: RedisNamespace, resource_type: str) -> str:
        """
        生成 key 匹配模式

        用于 SCAN/KEYS 命令批量查询。

        Args:
            namespace: 命名空间
            resource_type: 资源类型

        Returns:
            匹配模式 (如 "riverbit:agent:session:*")
        """
        return self._build_key(namespace, resource_type, "*")


# 全局 Key 构建器实例
redis_keys = RedisKeyBuilder()
