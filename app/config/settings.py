"""
配置管理模块

使用 Pydantic 的 Settings 类管理应用配置，提供类型检查和验证功能。
所有配置项从环境变量加载，支持 .env 文件。
"""

from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """应用配置类"""

    # ============ 环境配置 ============
    ENVIRONMENT: str = "development"  # production, development, test

    # ============ API配置 ============
    API_HOST: str = "0.0.0.0"
    API_PORT: int = 8000
    API_DEBUG: bool = True

    # ============ 安全配置 ============
    # JWT 密钥 (需与 user-service 保持一致)
    SECRET_KEY: str = "your-super-secret-key-change-in-production"

    # ============ JWT配置 ============
    JWT_ALGORITHM: str = "HS256"

    # ============ Redis配置 ============
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_DB: int = 0
    REDIS_PASSWORD: Optional[str] = None
    REDIS_USERNAME: Optional[str] = None
    REDIS_USE_SSL: bool = False
    REDIS_TIMEOUT: int = 10

    # ============ 数据库配置 ============
    DB_USER: Optional[str] = None
    DB_PASSWORD: Optional[str] = None
    DB_HOST: Optional[str] = None
    DB_PORT: Optional[int] = None
    DB_NAME: Optional[str] = None
    DB_ECHO: bool = False  # 是否输出 SQL 日志

    # ============ 日志配置 ============
    LOG_LEVEL: str = "INFO"

    # ============ 跨域配置 ============
    CORS_ORIGINS: List[str] = ["*"]

    # ============ OpenRouter 配置 ============
    # OpenRouter API Key (从 https://openrouter.ai/keys 获取)
    OPENROUTER_API_KEY: str = ""
    # OpenRouter API Base URL
    OPENROUTER_BASE_URL: str = "https://openrouter.ai/api/v1"
    # 默认 Agent 模型 (OpenRouter 格式)
    # 支持: anthropic/claude-sonnet-4, openai/gpt-4o, google/gemini-pro 等
    AGENT_MODEL: str = "anthropic/claude-sonnet-4"

    # Pydantic v2 中使用 model_config 替代 Config 类
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",  # 忽略 .env 中未定义的字段
    )


# 创建全局配置实例
settings = Settings()
