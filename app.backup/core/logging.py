"""
Logging configuration for Delta Terminal.

Provides structured JSON logging with session tracking and performance metrics.
Uses Loguru for enhanced logging capabilities.
"""

import sys
import time
import uuid
from contextvars import ContextVar
from functools import wraps
from typing import Any, Callable, Optional

from loguru import logger

from app.config.settings import settings

# Context variables for request/session tracking
session_id_var: ContextVar[Optional[str]] = ContextVar("session_id", default=None)
request_id_var: ContextVar[Optional[str]] = ContextVar("request_id", default=None)
user_id_var: ContextVar[Optional[str]] = ContextVar("user_id", default=None)


class LogContext:
    """
    Context manager for adding contextual information to logs.

    Usage:
        with LogContext(session_id="abc123", user_id="user1"):
            logger.info("Processing request")
    """

    def __init__(
        self,
        session_id: Optional[str] = None,
        request_id: Optional[str] = None,
        user_id: Optional[str] = None,
    ):
        self.session_id = session_id
        self.request_id = request_id or str(uuid.uuid4())[:8]
        self.user_id = user_id
        self._tokens: list = []

    def __enter__(self) -> "LogContext":
        if self.session_id:
            self._tokens.append(session_id_var.set(self.session_id))
        if self.request_id:
            self._tokens.append(request_id_var.set(self.request_id))
        if self.user_id:
            self._tokens.append(user_id_var.set(self.user_id))
        return self

    def __exit__(self, *args: Any) -> None:
        for token in self._tokens:
            try:
                token.var.reset(token)
            except ValueError:
                pass


def _serialize_record(record: dict) -> str:
    """
    Serialize log record to JSON format with context information.
    """
    import json
    from datetime import datetime

    # Extract context variables
    session_id = session_id_var.get()
    request_id = request_id_var.get()
    user_id = user_id_var.get()

    # Build structured log entry
    log_entry = {
        "timestamp": datetime.utcnow().isoformat() + "Z",
        "level": record["level"].name,
        "message": record["message"],
        "module": record["module"],
        "function": record["function"],
        "line": record["line"],
    }

    # Add context if available
    if session_id:
        log_entry["session_id"] = session_id
    if request_id:
        log_entry["request_id"] = request_id
    if user_id:
        log_entry["user_id"] = user_id

    # Add extra fields from record
    if record.get("extra"):
        for key, value in record["extra"].items():
            if key not in ("session_id", "request_id", "user_id"):
                log_entry[key] = value

    # Add exception info if present
    if record["exception"]:
        log_entry["exception"] = {
            "type": record["exception"].type.__name__ if record["exception"].type else None,
            "value": str(record["exception"].value) if record["exception"].value else None,
            "traceback": record["exception"].traceback is not None,
        }

    return json.dumps(log_entry, default=str)


def _format_text(record: dict) -> str:
    """
    Format log record as human-readable text.
    """
    session_id = session_id_var.get()
    request_id = request_id_var.get()

    context_parts = []
    if session_id:
        context_parts.append(f"session={session_id[:8]}")
    if request_id:
        context_parts.append(f"req={request_id[:8]}")

    context_str = f" [{' '.join(context_parts)}]" if context_parts else ""

    return (
        "<green>{time:YYYY-MM-DD HH:mm:ss.SSS}</green> | "
        "<level>{level: <8}</level> | "
        "<cyan>{module}</cyan>:<cyan>{function}</cyan>:<cyan>{line}</cyan>"
        f"{context_str} - "
        "<level>{message}</level>\n"
    )


def _json_sink(message: Any) -> None:
    """
    Custom sink for JSON formatted logs.
    Writes serialized JSON to stderr.
    """
    record = message.record
    serialized = _serialize_record(record)
    sys.stderr.write(serialized + "\n")


def setup_logging() -> None:
    """
    Configure application logging based on settings.

    Sets up:
    - Console output (JSON or text format based on settings)
    - File output if LOG_FILE is configured
    - Log rotation and retention
    """
    # Remove default handler
    logger.remove()

    # Determine format based on settings
    if settings.LOG_FORMAT == "json":
        # Use custom sink for JSON to avoid format string issues
        logger.add(
            _json_sink,
            level=settings.LOG_LEVEL,
            backtrace=settings.DEBUG,
            diagnose=settings.DEBUG,
        )
    else:
        # Use text format with colors
        logger.add(
            sys.stderr,
            format=_format_text,
            level=settings.LOG_LEVEL,
            colorize=True,
            backtrace=settings.DEBUG,
            diagnose=settings.DEBUG,
        )

    # Add file handler if configured
    if settings.LOG_FILE:
        logger.add(
            settings.LOG_FILE,
            format="{message}",
            level=settings.LOG_LEVEL,
            rotation=settings.LOG_ROTATION,
            retention=settings.LOG_RETENTION,
            compression="gz",
            backtrace=True,
            diagnose=True,
            serialize=True,  # Use loguru's built-in JSON serialization for files
        )

    logger.info(
        "Logging configured",
        level=settings.LOG_LEVEL,
        format=settings.LOG_FORMAT,
        file=settings.LOG_FILE,
    )


def get_logger(name: Optional[str] = None) -> "logger":
    """
    Get a logger instance with optional name binding.

    Args:
        name: Optional module/component name to bind to logger

    Returns:
        Configured logger instance
    """
    if name:
        return logger.bind(component=name)
    return logger


def log_performance(operation: Optional[str] = None) -> Callable:
    """
    Decorator to log function execution time and performance metrics.

    Args:
        operation: Optional name for the operation (defaults to function name)

    Usage:
        @log_performance("database_query")
        async def fetch_data():
            ...
    """
    def decorator(func: Callable) -> Callable:
        op_name = operation or func.__name__

        @wraps(func)
        async def async_wrapper(*args: Any, **kwargs: Any) -> Any:
            start_time = time.perf_counter()
            try:
                result = await func(*args, **kwargs)
                elapsed_ms = (time.perf_counter() - start_time) * 1000
                logger.info(
                    f"Operation completed: {op_name}",
                    operation=op_name,
                    duration_ms=round(elapsed_ms, 2),
                    status="success",
                )
                return result
            except Exception as e:
                elapsed_ms = (time.perf_counter() - start_time) * 1000
                logger.error(
                    f"Operation failed: {op_name}",
                    operation=op_name,
                    duration_ms=round(elapsed_ms, 2),
                    status="error",
                    error=str(e),
                )
                raise

        @wraps(func)
        def sync_wrapper(*args: Any, **kwargs: Any) -> Any:
            start_time = time.perf_counter()
            try:
                result = func(*args, **kwargs)
                elapsed_ms = (time.perf_counter() - start_time) * 1000
                logger.info(
                    f"Operation completed: {op_name}",
                    operation=op_name,
                    duration_ms=round(elapsed_ms, 2),
                    status="success",
                )
                return result
            except Exception as e:
                elapsed_ms = (time.perf_counter() - start_time) * 1000
                logger.error(
                    f"Operation failed: {op_name}",
                    operation=op_name,
                    duration_ms=round(elapsed_ms, 2),
                    status="error",
                    error=str(e),
                )
                raise

        import asyncio
        if asyncio.iscoroutinefunction(func):
            return async_wrapper
        return sync_wrapper

    return decorator
