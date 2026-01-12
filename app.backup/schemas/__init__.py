"""
Delta Terminal API Schemas

This module exports all Pydantic data models used throughout the Delta Terminal API.
Organized into logical groups for easy importing.

Usage:
    from app.schemas import BaseResponse, StrategyCreate, OrderResponse
    from app.schemas.insight import InsightData, InsightParam
"""

# =============================================================================
# Base Schemas
# =============================================================================
from app.schemas.base import (
    BaseResponse,
    BatchOperationResponse,
    ErrorResponse,
    HealthCheckResponse,
    PaginatedResponse,
)

# =============================================================================
# Insight Schemas (A2UI)
# =============================================================================
from app.schemas.insight import (
    ActionType,
    ActionVariant,
    ClarificationCategory,
    ClarificationInsight,
    ClarificationOption,
    HeatmapZone,
    InsightAction,
    InsightData,
    InsightParam,
    InsightType,
    ParamOption,
    ParamType,
)

# =============================================================================
# Strategy Schemas
# =============================================================================
from app.schemas.strategy import (
    RiskSettings,
    StrategyConfig,
    StrategyCreate,
    StrategyListResponse,
    StrategyPerformance,
    StrategyResponse,
    StrategyStatus,
    StrategyType,
    StrategyUpdate,
    TimeFrame,
)

# =============================================================================
# Order Schemas
# =============================================================================
from app.schemas.order import (
    ExecutionReport,
    IcebergProgress,
    OrderCancel,
    OrderCreate,
    OrderListResponse,
    OrderModify,
    OrderQuery,
    OrderResponse,
    OrderSide,
    OrderStatus,
    OrderType,
    TimeInForce,
    TWAPProgress,
    TWAPSliceStatus,
)

# =============================================================================
# Risk Schemas
# =============================================================================
from app.schemas.risk import (
    EmergencyStopRequest,
    EmergencyStopResponse,
    PnLRiskMetrics,
    PositionRiskMetrics,
    RiskAlert,
    RiskAlertCreate,
    RiskAlertLevel,
    RiskAlertListResponse,
    RiskAlertType,
    RiskLimits,
    RiskLimitsUpdate,
    RiskRuleType,
    RiskSummary,
)

# =============================================================================
# Export All
# =============================================================================
__all__ = [
    # Base
    "BaseResponse",
    "ErrorResponse",
    "PaginatedResponse",
    "HealthCheckResponse",
    "BatchOperationResponse",
    # Insight (A2UI)
    "InsightType",
    "ParamType",
    "ActionType",
    "ActionVariant",
    "ParamOption",
    "HeatmapZone",
    "InsightParam",
    "InsightAction",
    "InsightData",
    "ClarificationCategory",
    "ClarificationOption",
    "ClarificationInsight",
    # Strategy
    "StrategyType",
    "StrategyStatus",
    "TimeFrame",
    "RiskSettings",
    "StrategyConfig",
    "StrategyCreate",
    "StrategyUpdate",
    "StrategyResponse",
    "StrategyListResponse",
    "StrategyPerformance",
    # Order
    "OrderType",
    "OrderSide",
    "OrderStatus",
    "TimeInForce",
    "OrderCreate",
    "ExecutionReport",
    "OrderResponse",
    "OrderQuery",
    "OrderListResponse",
    "OrderCancel",
    "OrderModify",
    "TWAPSliceStatus",
    "TWAPProgress",
    "IcebergProgress",
    # Risk
    "RiskAlertLevel",
    "RiskAlertType",
    "RiskRuleType",
    "RiskAlert",
    "RiskAlertCreate",
    "RiskAlertListResponse",
    "RiskLimits",
    "RiskLimitsUpdate",
    "PositionRiskMetrics",
    "PnLRiskMetrics",
    "RiskSummary",
    "EmergencyStopRequest",
    "EmergencyStopResponse",
]
