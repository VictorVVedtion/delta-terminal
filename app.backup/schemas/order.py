"""
Order Schema Definitions

Defines all schemas related to order creation, management,
and execution tracking.
"""

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


# =============================================================================
# Enumerations
# =============================================================================


class OrderType(str, Enum):
    """Supported order types"""

    MARKET = "market"  # Execute at current market price
    LIMIT = "limit"  # Execute at specified price or better
    TWAP = "twap"  # Time-weighted average price
    ICEBERG = "iceberg"  # Hidden order with visible portion
    STOP_LOSS = "stop_loss"  # Stop loss order
    TAKE_PROFIT = "take_profit"  # Take profit order
    STOP_LIMIT = "stop_limit"  # Stop limit order


class OrderSide(str, Enum):
    """Order side/direction"""

    BUY = "buy"
    SELL = "sell"


class OrderStatus(str, Enum):
    """Order lifecycle status"""

    PENDING = "pending"  # Awaiting processing
    SUBMITTED = "submitted"  # Submitted to exchange
    OPEN = "open"  # Active on exchange
    PARTIAL = "partial"  # Partially filled
    FILLED = "filled"  # Completely filled
    CANCELLED = "cancelled"  # Cancelled by user
    REJECTED = "rejected"  # Rejected by exchange
    EXPIRED = "expired"  # Order expired
    FAILED = "failed"  # Execution failed


class TimeInForce(str, Enum):
    """Order time-in-force policies"""

    GTC = "GTC"  # Good Till Cancel
    IOC = "IOC"  # Immediate or Cancel
    FOK = "FOK"  # Fill or Kill
    GTD = "GTD"  # Good Till Date


# =============================================================================
# Order Create Schemas
# =============================================================================


class OrderCreate(BaseModel):
    """Schema for creating a new order"""

    model_config = ConfigDict(from_attributes=True)

    symbol: str = Field(..., description="Trading pair symbol (e.g., 'BTC/USDT')")
    type: OrderType = Field(..., description="Order type")
    side: OrderSide = Field(..., description="Order side (buy/sell)")
    amount: float = Field(..., gt=0, description="Order amount in base currency")
    price: Optional[float] = Field(
        default=None, gt=0, description="Order price (required for limit orders)"
    )

    # Time in force
    time_in_force: TimeInForce = Field(
        default=TimeInForce.GTC, description="Order time-in-force policy"
    )

    # TWAP parameters
    slices: Optional[int] = Field(
        default=None, gt=0, le=100, description="Number of TWAP slices"
    )
    interval: Optional[int] = Field(
        default=None, gt=0, description="Interval between TWAP slices in seconds"
    )

    # Iceberg parameters
    visible_ratio: Optional[float] = Field(
        default=None,
        gt=0,
        le=1,
        description="Visible portion ratio for iceberg orders",
    )

    # Stop parameters
    stop_price: Optional[float] = Field(
        default=None, gt=0, description="Stop trigger price"
    )
    trigger_condition: Optional[str] = Field(
        default=None, description="Stop trigger condition"
    )

    # Metadata
    strategy_id: Optional[str] = Field(
        default=None, description="Associated strategy ID"
    )
    client_order_id: Optional[str] = Field(
        default=None, description="Client-specified order ID"
    )
    notes: Optional[str] = Field(
        default=None, max_length=500, description="Order notes"
    )

    # Paper trading
    paper_trading: bool = Field(
        default=False, description="Whether this is a paper trading order"
    )


# =============================================================================
# Order Response Schemas
# =============================================================================


class ExecutionReport(BaseModel):
    """Individual trade execution report"""

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Execution ID")
    order_id: str = Field(..., description="Parent order ID")
    exchange_trade_id: Optional[str] = Field(
        default=None, description="Exchange trade ID"
    )
    timestamp: datetime = Field(..., description="Execution timestamp")
    price: float = Field(..., gt=0, description="Execution price")
    amount: float = Field(..., gt=0, description="Executed amount")
    fee: float = Field(..., ge=0, description="Trading fee")
    fee_currency: str = Field(..., description="Fee currency")


class OrderResponse(BaseModel):
    """Order response model"""

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Order unique identifier")
    symbol: str = Field(..., description="Trading pair symbol")
    type: OrderType = Field(..., description="Order type")
    side: OrderSide = Field(..., description="Order side")
    amount: float = Field(..., description="Order amount")
    price: Optional[float] = Field(default=None, description="Order price")
    status: OrderStatus = Field(..., description="Current order status")

    # Execution info
    filled_amount: float = Field(default=0.0, description="Filled amount")
    remaining_amount: float = Field(default=0.0, description="Remaining amount")
    average_price: Optional[float] = Field(
        default=None, description="Average fill price"
    )
    total_fee: float = Field(default=0.0, description="Total fees paid")

    # Time in force
    time_in_force: TimeInForce = Field(..., description="Time-in-force policy")

    # Exchange info
    exchange: str = Field(..., description="Exchange name")
    exchange_order_id: Optional[str] = Field(
        default=None, description="Exchange order ID"
    )

    # Advanced order params
    slices: Optional[int] = Field(default=None, description="TWAP slices")
    interval: Optional[int] = Field(default=None, description="TWAP interval")
    visible_ratio: Optional[float] = Field(
        default=None, description="Iceberg visible ratio"
    )
    stop_price: Optional[float] = Field(default=None, description="Stop price")

    # Metadata
    strategy_id: Optional[str] = Field(default=None, description="Strategy ID")
    client_order_id: Optional[str] = Field(
        default=None, description="Client order ID"
    )
    notes: Optional[str] = Field(default=None, description="Order notes")
    paper_trading: bool = Field(default=False, description="Paper trading flag")

    # Timestamps
    created_at: datetime = Field(..., description="Creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    submitted_at: Optional[datetime] = Field(
        default=None, description="Submission timestamp"
    )
    filled_at: Optional[datetime] = Field(
        default=None, description="Fill completion timestamp"
    )

    # Executions
    executions: list[ExecutionReport] = Field(
        default_factory=list, description="Execution reports"
    )

    # Error info
    error_message: Optional[str] = Field(
        default=None, description="Error message if failed"
    )


# =============================================================================
# Order List & Query Schemas
# =============================================================================


class OrderQuery(BaseModel):
    """Query parameters for order list"""

    model_config = ConfigDict(from_attributes=True)

    symbol: Optional[str] = Field(default=None, description="Filter by symbol")
    status: Optional[OrderStatus] = Field(default=None, description="Filter by status")
    side: Optional[OrderSide] = Field(default=None, description="Filter by side")
    type: Optional[OrderType] = Field(default=None, description="Filter by type")
    strategy_id: Optional[str] = Field(
        default=None, description="Filter by strategy ID"
    )
    start_time: Optional[datetime] = Field(
        default=None, description="Filter by start time"
    )
    end_time: Optional[datetime] = Field(default=None, description="Filter by end time")
    page: int = Field(default=1, ge=1, description="Page number")
    page_size: int = Field(default=20, ge=1, le=100, description="Page size")


class OrderListResponse(BaseModel):
    """Response for order list endpoint"""

    model_config = ConfigDict(from_attributes=True)

    orders: list[OrderResponse] = Field(
        default_factory=list, description="List of orders"
    )
    total: int = Field(..., ge=0, description="Total count")
    page: int = Field(..., ge=1, description="Current page")
    page_size: int = Field(..., ge=1, description="Page size")
    has_more: bool = Field(..., description="Whether there are more items")


# =============================================================================
# Order Action Schemas
# =============================================================================


class OrderCancel(BaseModel):
    """Schema for cancelling an order"""

    model_config = ConfigDict(from_attributes=True)

    order_id: str = Field(..., description="Order ID to cancel")
    reason: Optional[str] = Field(
        default=None, max_length=200, description="Cancellation reason"
    )


class OrderModify(BaseModel):
    """Schema for modifying an order"""

    model_config = ConfigDict(from_attributes=True)

    order_id: str = Field(..., description="Order ID to modify")
    price: Optional[float] = Field(default=None, gt=0, description="New price")
    amount: Optional[float] = Field(default=None, gt=0, description="New amount")


# =============================================================================
# TWAP & Iceberg Progress Schemas
# =============================================================================


class TWAPSliceStatus(BaseModel):
    """Status of a single TWAP slice"""

    model_config = ConfigDict(from_attributes=True)

    slice_id: str = Field(..., description="Slice ID")
    sequence: int = Field(..., ge=0, description="Slice sequence number")
    amount: float = Field(..., description="Slice amount")
    status: OrderStatus = Field(..., description="Slice status")
    filled_amount: float = Field(default=0.0, description="Filled amount")
    average_price: Optional[float] = Field(
        default=None, description="Average fill price"
    )
    scheduled_time: datetime = Field(..., description="Scheduled execution time")
    executed_at: Optional[datetime] = Field(
        default=None, description="Actual execution time"
    )


class TWAPProgress(BaseModel):
    """TWAP order execution progress"""

    model_config = ConfigDict(from_attributes=True)

    order_id: str = Field(..., description="Parent order ID")
    total_slices: int = Field(..., ge=0, description="Total number of slices")
    completed_slices: int = Field(..., ge=0, description="Completed slices")
    total_amount: float = Field(..., description="Total order amount")
    filled_amount: float = Field(..., description="Total filled amount")
    average_price: Optional[float] = Field(
        default=None, description="Overall average price"
    )
    progress_percent: float = Field(
        ..., ge=0, le=100, description="Progress percentage"
    )
    estimated_completion: Optional[datetime] = Field(
        default=None, description="Estimated completion time"
    )
    slices: list[TWAPSliceStatus] = Field(
        default_factory=list, description="Individual slice statuses"
    )


class IcebergProgress(BaseModel):
    """Iceberg order execution progress"""

    model_config = ConfigDict(from_attributes=True)

    order_id: str = Field(..., description="Parent order ID")
    total_amount: float = Field(..., description="Total order amount")
    visible_amount: float = Field(..., description="Currently visible amount")
    filled_amount: float = Field(..., description="Total filled amount")
    remaining_amount: float = Field(..., description="Remaining amount")
    visible_ratio: float = Field(..., description="Visible ratio")
    completed_slices: int = Field(..., ge=0, description="Completed visible slices")
    progress_percent: float = Field(
        ..., ge=0, le=100, description="Progress percentage"
    )
