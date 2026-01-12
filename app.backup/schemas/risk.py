"""
Risk Management Schema Definitions

Defines all schemas related to risk monitoring, alerts,
and risk limit management.
"""

from datetime import datetime
from enum import Enum
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


# =============================================================================
# Enumerations
# =============================================================================


class RiskAlertLevel(str, Enum):
    """Risk alert severity levels"""

    LOW = "low"  # Informational, no action needed
    MEDIUM = "medium"  # Warning, attention recommended
    HIGH = "high"  # Serious, action recommended
    CRITICAL = "critical"  # Critical, immediate action required


class RiskAlertType(str, Enum):
    """Types of risk alerts"""

    POSITION_LIMIT = "position_limit"  # Position size limit exceeded
    DAILY_LOSS = "daily_loss"  # Daily loss limit exceeded
    DRAWDOWN = "drawdown"  # Maximum drawdown exceeded
    LEVERAGE = "leverage"  # Leverage limit exceeded
    ORDER_SIZE = "order_size"  # Order size limit exceeded
    ORDER_FREQUENCY = "order_frequency"  # Order frequency limit exceeded
    CONSECUTIVE_LOSSES = "consecutive_losses"  # Too many consecutive losses
    EMERGENCY = "emergency"  # Emergency stop triggered
    MARGIN_CALL = "margin_call"  # Margin call warning
    LIQUIDATION = "liquidation"  # Liquidation risk


class RiskRuleType(str, Enum):
    """Types of risk rules"""

    POSITION_LIMIT = "position_limit"
    ORDER_SIZE_LIMIT = "order_size_limit"
    DAILY_LOSS_LIMIT = "daily_loss_limit"
    DRAWDOWN_LIMIT = "drawdown_limit"
    LEVERAGE_LIMIT = "leverage_limit"
    ORDER_FREQUENCY_LIMIT = "order_frequency_limit"


# =============================================================================
# Risk Alert Schemas
# =============================================================================


class RiskAlert(BaseModel):
    """Risk alert model"""

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Alert unique identifier")
    user_id: str = Field(..., description="User ID")
    type: RiskAlertType = Field(..., description="Alert type")
    level: RiskAlertLevel = Field(..., description="Alert severity level")
    message: str = Field(..., description="Human-readable alert message")
    details: dict = Field(default_factory=dict, description="Additional alert details")

    # Alert state
    acknowledged: bool = Field(
        default=False, description="Whether alert has been acknowledged"
    )
    acknowledged_at: Optional[datetime] = Field(
        default=None, description="Acknowledgement timestamp"
    )
    acknowledged_by: Optional[str] = Field(
        default=None, description="User who acknowledged"
    )

    # Related entities
    strategy_id: Optional[str] = Field(
        default=None, description="Related strategy ID"
    )
    order_id: Optional[str] = Field(default=None, description="Related order ID")
    symbol: Optional[str] = Field(default=None, description="Related symbol")

    # Timestamps
    created_at: datetime = Field(
        default_factory=datetime.utcnow, description="Alert creation time"
    )
    expires_at: Optional[datetime] = Field(
        default=None, description="Alert expiration time"
    )


class RiskAlertCreate(BaseModel):
    """Schema for creating a risk alert"""

    model_config = ConfigDict(from_attributes=True)

    user_id: str = Field(..., description="User ID")
    type: RiskAlertType = Field(..., description="Alert type")
    level: RiskAlertLevel = Field(..., description="Alert severity level")
    message: str = Field(..., description="Alert message")
    details: dict = Field(default_factory=dict, description="Additional details")
    strategy_id: Optional[str] = Field(default=None, description="Related strategy ID")
    order_id: Optional[str] = Field(default=None, description="Related order ID")
    symbol: Optional[str] = Field(default=None, description="Related symbol")


class RiskAlertListResponse(BaseModel):
    """Response for risk alert list endpoint"""

    model_config = ConfigDict(from_attributes=True)

    alerts: list[RiskAlert] = Field(
        default_factory=list, description="List of alerts"
    )
    total: int = Field(..., ge=0, description="Total count")
    page: int = Field(..., ge=1, description="Current page")
    page_size: int = Field(..., ge=1, description="Page size")
    unacknowledged_count: int = Field(
        ..., ge=0, description="Count of unacknowledged alerts"
    )


# =============================================================================
# Risk Limits Schemas
# =============================================================================


class RiskLimits(BaseModel):
    """Risk limits configuration"""

    model_config = ConfigDict(from_attributes=True)

    # Position limits
    max_position_size: float = Field(
        ..., gt=0, description="Maximum single position size (USDT)"
    )
    max_total_position: float = Field(
        ..., gt=0, description="Maximum total position value (USDT)"
    )
    max_position_concentration: float = Field(
        default=0.3,
        ge=0,
        le=1,
        description="Maximum concentration in single asset (ratio)",
    )

    # Loss limits
    max_daily_loss: float = Field(
        ..., gt=0, description="Maximum daily loss (USDT)"
    )
    max_daily_loss_percent: float = Field(
        default=0.05,
        ge=0,
        le=1,
        description="Maximum daily loss percentage",
    )
    max_drawdown: float = Field(
        ..., gt=0, description="Maximum drawdown (USDT)"
    )
    max_drawdown_percent: float = Field(
        default=0.15,
        ge=0,
        le=1,
        description="Maximum drawdown percentage",
    )

    # Order limits
    max_order_size: float = Field(
        ..., gt=0, description="Maximum single order size (USDT)"
    )
    min_order_size: float = Field(
        default=10.0, gt=0, description="Minimum order size (USDT)"
    )

    # Leverage limits
    max_leverage: float = Field(
        default=10.0, ge=1, le=125, description="Maximum leverage"
    )

    # Frequency limits
    max_order_frequency: int = Field(
        default=60, ge=1, description="Maximum orders per minute"
    )
    max_consecutive_losses: int = Field(
        default=5, ge=1, description="Maximum consecutive losses before alert"
    )


class RiskLimitsUpdate(BaseModel):
    """Schema for updating risk limits"""

    model_config = ConfigDict(from_attributes=True)

    max_position_size: Optional[float] = Field(
        default=None, gt=0, description="Maximum single position size"
    )
    max_total_position: Optional[float] = Field(
        default=None, gt=0, description="Maximum total position"
    )
    max_position_concentration: Optional[float] = Field(
        default=None, ge=0, le=1, description="Maximum concentration"
    )
    max_daily_loss: Optional[float] = Field(
        default=None, gt=0, description="Maximum daily loss"
    )
    max_daily_loss_percent: Optional[float] = Field(
        default=None, ge=0, le=1, description="Maximum daily loss percent"
    )
    max_drawdown: Optional[float] = Field(
        default=None, gt=0, description="Maximum drawdown"
    )
    max_drawdown_percent: Optional[float] = Field(
        default=None, ge=0, le=1, description="Maximum drawdown percent"
    )
    max_order_size: Optional[float] = Field(
        default=None, gt=0, description="Maximum order size"
    )
    min_order_size: Optional[float] = Field(
        default=None, gt=0, description="Minimum order size"
    )
    max_leverage: Optional[float] = Field(
        default=None, ge=1, le=125, description="Maximum leverage"
    )
    max_order_frequency: Optional[int] = Field(
        default=None, ge=1, description="Maximum order frequency"
    )


# =============================================================================
# Risk Metrics Schemas
# =============================================================================


class PositionRiskMetrics(BaseModel):
    """Position-related risk metrics"""

    model_config = ConfigDict(from_attributes=True)

    total_position_value: float = Field(
        ..., description="Total position value (USDT)"
    )
    max_position_value: float = Field(..., description="Maximum allowed position")
    position_utilization: float = Field(
        ..., ge=0, le=1, description="Position utilization ratio"
    )
    largest_position_symbol: Optional[str] = Field(
        default=None, description="Symbol with largest position"
    )
    largest_position_value: float = Field(
        default=0.0, description="Largest position value"
    )
    concentration_ratio: float = Field(
        default=0.0, ge=0, le=1, description="Position concentration ratio"
    )
    open_positions_count: int = Field(
        default=0, ge=0, description="Number of open positions"
    )


class PnLRiskMetrics(BaseModel):
    """Profit/Loss risk metrics"""

    model_config = ConfigDict(from_attributes=True)

    daily_pnl: float = Field(..., description="Daily P&L (USDT)")
    daily_pnl_percent: float = Field(..., description="Daily P&L percentage")
    unrealized_pnl: float = Field(..., description="Unrealized P&L")
    realized_pnl: float = Field(..., description="Realized P&L")
    max_drawdown: float = Field(..., description="Maximum drawdown (USDT)")
    max_drawdown_percent: float = Field(..., description="Maximum drawdown percentage")
    current_drawdown: float = Field(..., description="Current drawdown")
    peak_equity: float = Field(..., description="Peak equity value")
    current_equity: float = Field(..., description="Current equity value")
    consecutive_losses: int = Field(
        default=0, ge=0, description="Current consecutive losses"
    )
    win_rate: float = Field(
        default=0.0, ge=0, le=100, description="Win rate percentage"
    )


class RiskSummary(BaseModel):
    """Overall risk summary"""

    model_config = ConfigDict(from_attributes=True)

    user_id: str = Field(..., description="User ID")
    overall_risk_level: RiskAlertLevel = Field(
        ..., description="Overall risk level"
    )
    position_metrics: PositionRiskMetrics = Field(
        ..., description="Position risk metrics"
    )
    pnl_metrics: PnLRiskMetrics = Field(..., description="P&L risk metrics")

    # Alert counts
    active_alerts: int = Field(default=0, ge=0, description="Active alert count")
    critical_alerts: int = Field(
        default=0, ge=0, description="Critical alert count"
    )
    high_alerts: int = Field(default=0, ge=0, description="High alert count")

    # Violations
    violations: list[str] = Field(
        default_factory=list, description="Current violations"
    )
    warnings: list[str] = Field(
        default_factory=list, description="Current warnings"
    )
    recommendations: list[str] = Field(
        default_factory=list, description="Risk recommendations"
    )

    # Timestamps
    calculated_at: datetime = Field(
        default_factory=datetime.utcnow, description="Calculation timestamp"
    )


# =============================================================================
# Emergency Stop Schemas
# =============================================================================


class EmergencyStopRequest(BaseModel):
    """Request for emergency stop"""

    model_config = ConfigDict(from_attributes=True)

    user_id: str = Field(..., description="User ID")
    reason: str = Field(..., description="Reason for emergency stop")
    close_positions: bool = Field(
        default=True, description="Whether to close all positions"
    )
    cancel_orders: bool = Field(
        default=True, description="Whether to cancel all orders"
    )
    pause_strategies: bool = Field(
        default=True, description="Whether to pause all strategies"
    )


class EmergencyStopResponse(BaseModel):
    """Response for emergency stop"""

    model_config = ConfigDict(from_attributes=True)

    success: bool = Field(..., description="Whether emergency stop succeeded")
    message: str = Field(..., description="Result message")
    closed_positions: list[str] = Field(
        default_factory=list, description="List of closed position IDs"
    )
    cancelled_orders: list[str] = Field(
        default_factory=list, description="List of cancelled order IDs"
    )
    paused_strategies: list[str] = Field(
        default_factory=list, description="List of paused strategy IDs"
    )
    errors: list[str] = Field(
        default_factory=list, description="Any errors encountered"
    )
    executed_at: datetime = Field(
        default_factory=datetime.utcnow, description="Execution timestamp"
    )
