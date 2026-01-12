"""
Strategy Schema Definitions

Defines all schemas related to trading strategy creation,
configuration, and management.
"""

from datetime import datetime
from enum import Enum
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field


# =============================================================================
# Enumerations
# =============================================================================


class StrategyType(str, Enum):
    """Supported strategy types"""

    GRID = "grid"  # Grid trading strategy
    DCA = "dca"  # Dollar-cost averaging
    MOMENTUM = "momentum"  # Momentum-based trading
    RSI = "rsi"  # RSI indicator strategy
    MACD = "macd"  # MACD indicator strategy
    BOLLINGER = "bollinger"  # Bollinger bands strategy
    BREAKOUT = "breakout"  # Breakout strategy
    MEAN_REVERSION = "mean_reversion"  # Mean reversion strategy
    TREND_FOLLOWING = "trend_following"  # Trend following strategy
    ARBITRAGE = "arbitrage"  # Arbitrage strategy
    CUSTOM = "custom"  # Custom user-defined strategy


class StrategyStatus(str, Enum):
    """Strategy lifecycle status"""

    DRAFT = "draft"  # Initial creation, not yet activated
    PENDING = "pending"  # Awaiting validation/approval
    ACTIVE = "active"  # Currently running
    PAUSED = "paused"  # Temporarily paused
    STOPPED = "stopped"  # Manually stopped
    COMPLETED = "completed"  # Reached target/completed
    FAILED = "failed"  # Failed due to error
    ARCHIVED = "archived"  # Archived, no longer active


class TimeFrame(str, Enum):
    """Supported timeframes for strategy analysis"""

    M1 = "1m"  # 1 minute
    M5 = "5m"  # 5 minutes
    M15 = "15m"  # 15 minutes
    M30 = "30m"  # 30 minutes
    H1 = "1h"  # 1 hour
    H4 = "4h"  # 4 hours
    D1 = "1d"  # 1 day
    W1 = "1w"  # 1 week


# =============================================================================
# Risk Settings
# =============================================================================


class RiskSettings(BaseModel):
    """Risk management settings for a strategy"""

    model_config = ConfigDict(from_attributes=True)

    stop_loss_percent: Optional[float] = Field(
        default=None, ge=0, le=100, description="Stop loss percentage"
    )
    take_profit_percent: Optional[float] = Field(
        default=None, ge=0, le=100, description="Take profit percentage"
    )
    max_position_size: Optional[float] = Field(
        default=None, gt=0, description="Maximum position size in base currency"
    )
    max_position_value: Optional[float] = Field(
        default=None, gt=0, description="Maximum position value in quote currency"
    )
    max_drawdown_percent: Optional[float] = Field(
        default=None, ge=0, le=100, description="Maximum allowed drawdown percentage"
    )
    trailing_stop_percent: Optional[float] = Field(
        default=None, ge=0, le=100, description="Trailing stop loss percentage"
    )
    leverage: Optional[float] = Field(
        default=1.0, ge=1, le=125, description="Leverage multiplier"
    )


# =============================================================================
# Strategy Configuration
# =============================================================================


class StrategyConfig(BaseModel):
    """Complete strategy configuration"""

    model_config = ConfigDict(from_attributes=True)

    type: StrategyType = Field(..., description="Strategy type")
    symbol: str = Field(..., description="Trading pair symbol (e.g., 'BTC/USDT')")
    exchange: str = Field(default="binance", description="Exchange name")
    timeframe: TimeFrame = Field(default=TimeFrame.H1, description="Analysis timeframe")

    # Strategy-specific parameters
    params: dict[str, Any] = Field(
        default_factory=dict, description="Strategy-specific parameters"
    )

    # Risk settings
    risk_settings: Optional[RiskSettings] = Field(
        default=None, description="Risk management settings"
    )

    # Execution settings
    paper_trading: bool = Field(
        default=True, description="Whether to use paper trading mode"
    )
    auto_start: bool = Field(
        default=False, description="Whether to auto-start strategy after creation"
    )


# =============================================================================
# Strategy CRUD Schemas
# =============================================================================


class StrategyCreate(BaseModel):
    """Schema for creating a new strategy"""

    model_config = ConfigDict(from_attributes=True)

    name: str = Field(
        ..., min_length=1, max_length=100, description="Strategy name"
    )
    description: Optional[str] = Field(
        default=None, max_length=500, description="Strategy description"
    )
    config: StrategyConfig = Field(..., description="Strategy configuration")
    tags: list[str] = Field(
        default_factory=list, description="Tags for categorization"
    )


class StrategyUpdate(BaseModel):
    """Schema for updating an existing strategy"""

    model_config = ConfigDict(from_attributes=True)

    name: Optional[str] = Field(
        default=None, min_length=1, max_length=100, description="Strategy name"
    )
    description: Optional[str] = Field(
        default=None, max_length=500, description="Strategy description"
    )
    config: Optional[StrategyConfig] = Field(
        default=None, description="Strategy configuration"
    )
    status: Optional[StrategyStatus] = Field(
        default=None, description="Strategy status"
    )
    tags: Optional[list[str]] = Field(
        default=None, description="Tags for categorization"
    )


class StrategyResponse(BaseModel):
    """Strategy response model"""

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Strategy unique identifier")
    user_id: str = Field(..., description="Owner user ID")
    name: str = Field(..., description="Strategy name")
    description: Optional[str] = Field(default=None, description="Strategy description")
    config: StrategyConfig = Field(..., description="Strategy configuration")
    status: StrategyStatus = Field(..., description="Current status")
    tags: list[str] = Field(default_factory=list, description="Tags")

    # Performance metrics
    total_pnl: float = Field(default=0.0, description="Total profit/loss")
    total_trades: int = Field(default=0, description="Total number of trades")
    win_rate: Optional[float] = Field(default=None, description="Win rate percentage")

    # Timestamps
    created_at: datetime = Field(..., description="Creation timestamp")
    updated_at: datetime = Field(..., description="Last update timestamp")
    started_at: Optional[datetime] = Field(default=None, description="Start timestamp")
    stopped_at: Optional[datetime] = Field(default=None, description="Stop timestamp")


class StrategyListResponse(BaseModel):
    """Response for strategy list endpoint"""

    model_config = ConfigDict(from_attributes=True)

    strategies: list[StrategyResponse] = Field(
        default_factory=list, description="List of strategies"
    )
    total: int = Field(..., ge=0, description="Total count")
    page: int = Field(..., ge=1, description="Current page")
    page_size: int = Field(..., ge=1, description="Page size")
    has_more: bool = Field(..., description="Whether there are more items")


# =============================================================================
# Strategy Performance
# =============================================================================


class StrategyPerformance(BaseModel):
    """Strategy performance metrics"""

    model_config = ConfigDict(from_attributes=True)

    strategy_id: str = Field(..., description="Strategy ID")
    total_pnl: float = Field(..., description="Total profit/loss")
    total_pnl_percent: float = Field(..., description="Total PnL percentage")
    total_trades: int = Field(..., ge=0, description="Total trades executed")
    winning_trades: int = Field(..., ge=0, description="Number of winning trades")
    losing_trades: int = Field(..., ge=0, description="Number of losing trades")
    win_rate: float = Field(..., ge=0, le=100, description="Win rate percentage")
    max_drawdown: float = Field(..., description="Maximum drawdown")
    max_drawdown_percent: float = Field(..., description="Maximum drawdown percentage")
    sharpe_ratio: Optional[float] = Field(default=None, description="Sharpe ratio")
    profit_factor: Optional[float] = Field(default=None, description="Profit factor")
    average_trade_pnl: float = Field(..., description="Average PnL per trade")
    best_trade_pnl: float = Field(..., description="Best trade PnL")
    worst_trade_pnl: float = Field(..., description="Worst trade PnL")
    period_start: datetime = Field(..., description="Performance period start")
    period_end: datetime = Field(..., description="Performance period end")
