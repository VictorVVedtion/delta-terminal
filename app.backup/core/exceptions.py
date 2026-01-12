"""
Custom exception classes for Delta Terminal.

Provides a hierarchy of exceptions for different error categories
with structured error information for API responses.
"""

from typing import Any, Optional


class BaseAppException(Exception):
    """
    Base exception class for all application exceptions.

    Provides structured error information including:
    - Error code for programmatic handling
    - Human-readable message
    - Optional details for debugging
    - HTTP status code for API responses
    """

    error_code: str = "INTERNAL_ERROR"
    status_code: int = 500

    def __init__(
        self,
        message: str = "An unexpected error occurred",
        error_code: Optional[str] = None,
        status_code: Optional[int] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.message = message
        if error_code:
            self.error_code = error_code
        if status_code:
            self.status_code = status_code
        self.details = details or {}

    def to_dict(self) -> dict[str, Any]:
        """Convert exception to dictionary for API responses."""
        result = {
            "error": {
                "code": self.error_code,
                "message": self.message,
            }
        }
        if self.details:
            result["error"]["details"] = self.details
        return result

    def __repr__(self) -> str:
        return (
            f"{self.__class__.__name__}("
            f"message={self.message!r}, "
            f"error_code={self.error_code!r}, "
            f"status_code={self.status_code})"
        )


class AgentException(BaseAppException):
    """
    Exception raised by the AI agent during processing.

    Used for:
    - LLM API errors
    - Agent reasoning failures
    - Tool execution errors
    - Context overflow issues
    """

    error_code = "AGENT_ERROR"
    status_code = 500

    def __init__(
        self,
        message: str = "Agent processing failed",
        error_code: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
        session_id: Optional[str] = None,
    ):
        super().__init__(message, error_code, details=details)
        if session_id:
            self.details["session_id"] = session_id


class SkillException(BaseAppException):
    """
    Exception raised during skill execution.

    Used for:
    - Skill not found errors
    - Skill validation failures
    - Skill execution timeouts
    - Skill dependency errors
    """

    error_code = "SKILL_ERROR"
    status_code = 400

    def __init__(
        self,
        message: str = "Skill execution failed",
        skill_id: Optional[str] = None,
        error_code: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, error_code, details=details)
        if skill_id:
            self.details["skill_id"] = skill_id


class SessionException(BaseAppException):
    """
    Exception related to session management.

    Used for:
    - Session not found
    - Session expired
    - Session state corruption
    - Session limit exceeded
    """

    error_code = "SESSION_ERROR"
    status_code = 400

    def __init__(
        self,
        message: str = "Session error",
        session_id: Optional[str] = None,
        error_code: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, error_code, details=details)
        if session_id:
            self.details["session_id"] = session_id


class SessionNotFoundError(SessionException):
    """Raised when a requested session does not exist."""

    error_code = "SESSION_NOT_FOUND"
    status_code = 404

    def __init__(self, session_id: str):
        super().__init__(
            message=f"Session not found: {session_id}",
            session_id=session_id,
        )


class SessionExpiredError(SessionException):
    """Raised when a session has expired."""

    error_code = "SESSION_EXPIRED"
    status_code = 410

    def __init__(self, session_id: str):
        super().__init__(
            message=f"Session has expired: {session_id}",
            session_id=session_id,
        )


class ValidationException(BaseAppException):
    """
    Exception for input validation failures.

    Used for:
    - Request body validation
    - Parameter validation
    - Schema validation
    - Business rule validation
    """

    error_code = "VALIDATION_ERROR"
    status_code = 422

    def __init__(
        self,
        message: str = "Validation failed",
        field: Optional[str] = None,
        errors: Optional[list[dict[str, Any]]] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, details=details)
        if field:
            self.details["field"] = field
        if errors:
            self.details["errors"] = errors


class ConfigurationException(BaseAppException):
    """
    Exception for configuration-related errors.

    Used for:
    - Missing required configuration
    - Invalid configuration values
    - Environment setup issues
    """

    error_code = "CONFIGURATION_ERROR"
    status_code = 500

    def __init__(
        self,
        message: str = "Configuration error",
        config_key: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, details=details)
        if config_key:
            self.details["config_key"] = config_key


class ExchangeException(BaseAppException):
    """
    Exception for trading exchange-related errors.

    Used for:
    - Exchange connection failures
    - API rate limiting
    - Order execution failures
    - Market data errors
    """

    error_code = "EXCHANGE_ERROR"
    status_code = 502

    def __init__(
        self,
        message: str = "Exchange error",
        exchange: Optional[str] = None,
        error_code: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, error_code, details=details)
        if exchange:
            self.details["exchange"] = exchange


class RateLimitException(BaseAppException):
    """
    Exception for rate limiting errors.

    Used for:
    - API rate limit exceeded
    - Request throttling
    """

    error_code = "RATE_LIMIT_EXCEEDED"
    status_code = 429

    def __init__(
        self,
        message: str = "Rate limit exceeded",
        retry_after: Optional[int] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, details=details)
        if retry_after:
            self.details["retry_after"] = retry_after


class AuthenticationException(BaseAppException):
    """
    Exception for authentication failures.

    Used for:
    - Invalid credentials
    - Token expired
    - Missing authentication
    """

    error_code = "AUTHENTICATION_ERROR"
    status_code = 401

    def __init__(
        self,
        message: str = "Authentication failed",
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, details=details)


class AuthorizationException(BaseAppException):
    """
    Exception for authorization failures.

    Used for:
    - Insufficient permissions
    - Access denied
    - Resource forbidden
    """

    error_code = "AUTHORIZATION_ERROR"
    status_code = 403

    def __init__(
        self,
        message: str = "Access denied",
        resource: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, details=details)
        if resource:
            self.details["resource"] = resource


class ResourceNotFoundException(BaseAppException):
    """
    Exception for resource not found errors.

    Used for:
    - Entity not found
    - File not found
    - Endpoint not found
    """

    error_code = "RESOURCE_NOT_FOUND"
    status_code = 404

    def __init__(
        self,
        message: str = "Resource not found",
        resource_type: Optional[str] = None,
        resource_id: Optional[str] = None,
        details: Optional[dict[str, Any]] = None,
    ):
        super().__init__(message, details=details)
        if resource_type:
            self.details["resource_type"] = resource_type
        if resource_id:
            self.details["resource_id"] = resource_id
