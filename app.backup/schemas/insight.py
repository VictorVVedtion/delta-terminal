"""
A2UI InsightData Schema Definitions

A2UI (Agent-to-UI) is the core innovation of Delta Terminal 2.0.
Instead of returning plain text, AI returns structured InsightData
that can be rendered as interactive UI controls.

Core Philosophy: "AI Proposer, Human Approver"
"""

from datetime import datetime
from enum import Enum
from typing import Any, Literal, Optional, Union

from pydantic import BaseModel, ConfigDict, Field


# =============================================================================
# Enumerations
# =============================================================================


class InsightType(str, Enum):
    """Type of insight returned by AI"""

    STRATEGY_TYPE = "strategy_type"  # Strategy type selection
    STRATEGY_CONFIG = "strategy_config"  # Strategy configuration
    STRATEGY_CREATE = "strategy_create"  # Create a new strategy
    STRATEGY_MODIFY = "strategy_modify"  # Modify an existing strategy
    QUICK_TRADE = "quick_trade"  # Quick trade execution
    EXECUTION_RESULT = "execution_result"  # Trade execution result
    CLARIFICATION = "clarification"  # Request clarification from user
    RISK_ALERT = "risk_alert"  # Risk alert notification
    GENERAL_CHAT = "general_chat"  # General chat response
    PAPER_TRADING = "paper_trading"  # Paper trading order confirmation


class ParamType(str, Enum):
    """Supported parameter control types for UI rendering"""

    SLIDER = "slider"  # Numeric range slider
    HEATMAP_SLIDER = "heatmap_slider"  # Risk level heatmap slider
    NUMBER = "number"  # Number input
    TOGGLE = "toggle"  # Boolean toggle switch
    BUTTON_GROUP = "button_group"  # Radio button group
    SELECT = "select"  # Dropdown select
    INPUT = "input"  # Text input
    LOGIC_BUILDER = "logic_builder"  # Multi-condition logic builder


class ActionVariant(str, Enum):
    """Visual variant for action buttons"""

    DEFAULT = "default"
    PRIMARY = "primary"
    SECONDARY = "secondary"
    DESTRUCTIVE = "destructive"
    OUTLINE = "outline"
    GHOST = "ghost"


class ActionType(str, Enum):
    """Type of action to perform"""

    CONFIRM = "confirm"
    CANCEL = "cancel"
    SELECT = "select"
    SUBMIT = "submit"
    RESET = "reset"


# =============================================================================
# Parameter Option Models
# =============================================================================


class ParamOption(BaseModel):
    """Option for select/button_group parameters"""

    model_config = ConfigDict(from_attributes=True)

    value: Union[str, int, float] = Field(..., description="Option value")
    label: str = Field(..., description="Display label")
    description: Optional[str] = Field(default=None, description="Optional description")
    icon: Optional[str] = Field(default=None, description="Optional icon name")
    disabled: Optional[bool] = Field(default=False, description="Whether option is disabled")


class HeatmapZone(BaseModel):
    """Heatmap zone for risk level slider"""

    model_config = ConfigDict(from_attributes=True)

    start: float = Field(..., ge=0, le=100, description="Start value (percentage 0-100)")
    end: float = Field(..., ge=0, le=100, description="End value (percentage 0-100)")
    color: Literal["green", "gray", "red", "yellow", "blue", "orange"] = Field(
        ..., description="Zone color"
    )
    label: str = Field(..., description="Zone label")


# =============================================================================
# InsightParam Model
# =============================================================================


class InsightParam(BaseModel):
    """
    InsightParam - The polymorphic parameter control

    Each parameter specifies its type and the frontend renders
    the corresponding UI control based on the type.
    """

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Unique identifier for this parameter")
    label: str = Field(..., description="Display label")
    type: ParamType = Field(..., description="Control type for UI rendering")
    value: Optional[Any] = Field(default=None, description="Current value")
    default: Optional[Any] = Field(default=None, description="Default value")

    # Numeric constraints (for slider/number)
    min: Optional[float] = Field(default=None, description="Minimum value")
    max: Optional[float] = Field(default=None, description="Maximum value")
    step: Optional[float] = Field(default=None, description="Step increment")
    unit: Optional[str] = Field(default=None, description="Unit suffix (e.g., '%', 'hours')")
    precision: Optional[int] = Field(default=None, description="Decimal precision")

    # Options (for select/button_group)
    options: Optional[list[ParamOption]] = Field(
        default=None, description="Options for select/button_group"
    )

    # Heatmap zones (for heatmap_slider)
    heatmap_zones: Optional[list[HeatmapZone]] = Field(
        default=None, description="Heatmap zones for risk slider"
    )

    # Validation
    required: bool = Field(default=False, description="Whether this parameter is required")
    description: Optional[str] = Field(default=None, description="Help text/tooltip")
    placeholder: Optional[str] = Field(default=None, description="Placeholder text")

    # State
    disabled: Optional[bool] = Field(default=False, description="Whether param is disabled")
    readonly: Optional[bool] = Field(default=False, description="Whether param is read-only")
    hidden: Optional[bool] = Field(default=False, description="Whether param is hidden")

    # Advanced
    level: Literal[1, 2] = Field(
        default=1, description="Display level: 1 = core, 2 = advanced"
    )
    group: Optional[str] = Field(default=None, description="Parameter group name")


# =============================================================================
# InsightAction Model
# =============================================================================


class InsightAction(BaseModel):
    """Action button for insight UI"""

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Unique identifier for this action")
    label: str = Field(..., description="Button label")
    action: ActionType = Field(..., description="Action type to perform")
    variant: ActionVariant = Field(
        default=ActionVariant.DEFAULT, description="Visual variant"
    )
    disabled: Optional[bool] = Field(default=False, description="Whether action is disabled")
    icon: Optional[str] = Field(default=None, description="Optional icon name")
    tooltip: Optional[str] = Field(default=None, description="Tooltip text")


# =============================================================================
# InsightData Model
# =============================================================================


class InsightData(BaseModel):
    """
    The main InsightData structure returned by AI

    This is the core of A2UI - AI returns structured data
    that can be rendered as interactive UI controls.
    """

    model_config = ConfigDict(from_attributes=True)

    id: Optional[str] = Field(default=None, description="Unique identifier for this insight")
    scenario: InsightType = Field(..., description="Type/scenario of insight")
    title: str = Field(..., description="Title for the insight card")
    description: Optional[str] = Field(default=None, description="Detailed description")

    # Interactive parameters
    params: list[InsightParam] = Field(
        default_factory=list, description="Parameter list - the core of A2UI"
    )

    # Actions
    actions: list[InsightAction] = Field(
        default_factory=list, description="Available actions"
    )

    # Collected data
    collected_params: dict[str, Any] = Field(
        default_factory=dict,
        description="Parameters already collected in multi-step flow",
    )

    # Metadata
    metadata: dict[str, Any] = Field(
        default_factory=dict, description="Additional metadata"
    )

    # Timestamps
    created_at: datetime = Field(
        default_factory=datetime.utcnow, description="Creation timestamp"
    )
    expires_at: Optional[datetime] = Field(
        default=None, description="Expiration timestamp (for time-sensitive insights)"
    )


# =============================================================================
# Clarification Types
# =============================================================================


class ClarificationCategory(str, Enum):
    """Categories for clarification questions"""

    TRADING_PAIR = "trading_pair"
    STRATEGY_TYPE = "strategy_type"
    RISK_PREFERENCE = "risk_preference"
    TIMEFRAME = "timeframe"
    ENTRY_CONDITION = "entry_condition"
    EXIT_CONDITION = "exit_condition"
    POSITION_SIZE = "position_size"
    AMOUNT = "amount"
    GENERAL = "general"


class ClarificationOption(BaseModel):
    """Single option for clarification question"""

    model_config = ConfigDict(from_attributes=True)

    id: str = Field(..., description="Option identifier")
    label: str = Field(..., description="Display label")
    description: Optional[str] = Field(default=None, description="Detailed description")
    icon: Optional[str] = Field(default=None, description="Optional icon name")
    recommended: bool = Field(
        default=False, description="Whether this is the recommended option"
    )


class ClarificationInsight(InsightData):
    """
    Clarification insight - asks user for more information

    This is the core A2UI mechanism for handling vague/incomplete requests.
    """

    scenario: Literal[InsightType.CLARIFICATION] = InsightType.CLARIFICATION
    question: str = Field(..., description="The clarification question to ask")
    category: ClarificationCategory = Field(..., description="Category of clarification")
    options: list[ClarificationOption] = Field(
        default_factory=list, description="Available options for user to choose from"
    )
    allow_custom_input: bool = Field(
        default=True, description="Whether user can provide custom text input"
    )
    custom_input_placeholder: Optional[str] = Field(
        default=None, description="Placeholder for custom input field"
    )
    remaining_questions: int = Field(
        default=0, description="Estimated remaining questions in this flow"
    )
