"""
Base Schema Definitions for Delta Terminal API

Provides common response models and base classes for all API schemas.
"""

from datetime import datetime
from typing import Any, Generic, Optional, TypeVar

from pydantic import BaseModel, ConfigDict, Field

# Generic type for paginated items
T = TypeVar("T")


class BaseResponse(BaseModel):
    """
    Standard API response wrapper.

    All successful API responses should use this format.
    """

    model_config = ConfigDict(from_attributes=True)

    success: bool = Field(default=True, description="Whether the request was successful")
    message: str = Field(default="", description="Human-readable message")
    data: Optional[Any] = Field(default=None, description="Response payload data")
    timestamp: datetime = Field(
        default_factory=datetime.utcnow, description="Response timestamp"
    )


class ErrorResponse(BaseModel):
    """
    Standard error response format.

    Used for all API error responses to maintain consistency.
    """

    model_config = ConfigDict(from_attributes=True)

    success: bool = Field(default=False, description="Always false for errors")
    error_code: str = Field(..., description="Machine-readable error code")
    message: str = Field(..., description="Human-readable error message")
    details: Optional[dict] = Field(
        default=None, description="Additional error details for debugging"
    )
    timestamp: datetime = Field(
        default_factory=datetime.utcnow, description="Error timestamp"
    )


class PaginatedResponse(BaseModel, Generic[T]):
    """
    Paginated response wrapper for list endpoints.

    Supports cursor-based and offset-based pagination.
    """

    model_config = ConfigDict(from_attributes=True)

    items: list[T] = Field(default_factory=list, description="List of items")
    total: int = Field(..., ge=0, description="Total number of items")
    page: int = Field(..., ge=1, description="Current page number (1-indexed)")
    page_size: int = Field(..., ge=1, le=100, description="Number of items per page")
    has_more: bool = Field(..., description="Whether there are more items available")


class HealthCheckResponse(BaseModel):
    """
    Health check response for service status monitoring.
    """

    status: str = Field(..., description="Service health status")
    version: str = Field(..., description="Service version")
    timestamp: datetime = Field(
        default_factory=datetime.utcnow, description="Check timestamp"
    )
    dependencies: Optional[dict[str, bool]] = Field(
        default=None, description="Status of dependent services"
    )


class BatchOperationResponse(BaseModel):
    """
    Response for batch operations.
    """

    model_config = ConfigDict(from_attributes=True)

    success: bool = Field(..., description="Whether all operations succeeded")
    total: int = Field(..., ge=0, description="Total number of operations")
    succeeded: int = Field(..., ge=0, description="Number of successful operations")
    failed: int = Field(..., ge=0, description="Number of failed operations")
    errors: list[dict[str, Any]] = Field(
        default_factory=list, description="Details of failed operations"
    )
