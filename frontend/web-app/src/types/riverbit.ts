/**
 * RiverBit API Type Definitions
 *
 * RiverBit is the SSE-based streaming API layer for Delta Terminal.
 * It provides real-time AI chat capabilities with structured card responses.
 *
 * SSE Event Flow:
 * 1. start -> session_id
 * 2. token (multiple) -> streaming content
 * 3. step (optional) -> tool invocation status
 * 4. card (optional) -> structured UI card
 * 5. end -> completion status
 */

import type { InsightParam } from './insight'

// =============================================================================
// SSE Event Types
// =============================================================================

/**
 * SSE event type identifiers
 */
export type SSEEventType = 'start' | 'token' | 'step' | 'card' | 'end' | 'error'

/**
 * SSE start event - session initialization
 */
export interface SSEStartEvent {
  session_id: string
}

/**
 * SSE token event - streaming content chunk
 */
export interface SSETokenEvent {
  content: string
}

/**
 * SSE step event - tool/agent step notification
 */
export interface SSEStepEvent {
  tool: string
  message: string
}

/**
 * SSE card event - structured UI card
 */
export interface SSECardEvent {
  scenario: CardScenario
  data: CardData
}

/**
 * SSE end event - stream completion
 */
export interface SSEEndEvent {
  message: string
  is_complete: boolean
}

/**
 * SSE error event - error notification
 */
export interface SSEErrorEvent {
  code: string
  message: string
  details?: Record<string, unknown>
}

// =============================================================================
// Card Types
// =============================================================================

/**
 * Card scenario types for structured UI responses
 */
export type CardScenario =
  | 'STRATEGY_TYPE'       // Strategy type selection
  | 'STRATEGY_CONFIG'     // Strategy configuration
  | 'QUICK_TRADE'         // Quick trade execution
  | 'EXECUTION_RESULT'    // Trade execution result
  | 'CLARIFICATION'       // AI clarification question

/**
 * Union type for all card data types
 */
export type CardData =
  | StrategyTypeCardData
  | StrategyConfigCardData
  | QuickTradeCardData
  | ExecutionResultCardData
  | ClarificationCardData

/**
 * Strategy type selection card
 */
export interface StrategyTypeCardData {
  options: StrategyTypeOption[]
  recommended?: string
}

export interface StrategyTypeOption {
  id: string
  name: string
  description: string
  icon?: string
}

/**
 * Strategy configuration card
 */
export interface StrategyConfigCardData {
  strategy_type: string
  params: InsightParam[]
  defaults?: Record<string, unknown>
}

/**
 * Quick trade card for immediate execution
 */
export interface QuickTradeCardData {
  symbol: string
  side: 'long' | 'short'
  margin: number
  leverage: number
  price: number
  stop_loss?: number
  take_profit?: number
  estimated_liquidation?: number
  fee_estimate?: number
}

/**
 * Execution result card
 */
export interface ExecutionResultCardData {
  success: boolean
  order_id?: string
  executed_price?: number
  executed_quantity?: number
  message: string
  timestamp?: number
  details?: Record<string, unknown>
}

/**
 * Clarification question card
 */
export interface ClarificationCardData {
  question: string
  options: ClarificationOption[]
  allow_custom?: boolean
  context?: string
}

export interface ClarificationOption {
  id: string
  label: string
  description?: string
  icon?: string
  recommended?: boolean
}

// =============================================================================
// Request Types
// =============================================================================

/**
 * Chat stream request payload
 */
export interface ChatStreamRequest {
  /** Session ID for continuation (optional for new sessions) */
  session_id?: string
  /** User input - can be text or action payload */
  input: string | ActionPayload
  /** User's wallet address for personalization */
  wallet_address?: string
  /** AI model to use */
  model?: string
  /** Interaction mode */
  mode?: 'chat' | 'agent'
  /** Additional context */
  context?: ChatContext
}

/**
 * Action payload for card responses
 */
export interface ActionPayload {
  action: 'select' | 'confirm' | 'cancel' | 'modify'
  payload: Record<string, unknown>
  /** Reference to the card being responded to */
  card_id?: string
  /** Timestamp of the action */
  timestamp?: number
}

/**
 * Additional context for chat requests
 */
export interface ChatContext {
  /** Current strategy context */
  strategy_id?: string
  /** Current trading pair */
  symbol?: string
  /** Market data snapshot */
  market_data?: {
    price: number
    change_24h: number
    volume_24h: number
  }
  /** User's positions */
  positions?: Array<{
    symbol: string
    side: 'long' | 'short'
    size: number
    entry_price: number
    pnl: number
  }>
}

// =============================================================================
// Response Types
// =============================================================================

/**
 * Parsed SSE event
 */
export interface ParsedSSEEvent {
  type: SSEEventType
  data: SSEStartEvent | SSETokenEvent | SSEStepEvent | SSECardEvent | SSEEndEvent | SSEErrorEvent
  timestamp: number
  raw?: string
}

/**
 * Complete chat response after stream ends
 */
export interface ChatStreamResponse {
  session_id: string
  full_content: string
  cards: SSECardEvent[]
  steps: SSEStepEvent[]
  is_complete: boolean
  error?: SSEErrorEvent
  duration_ms: number
}

// =============================================================================
// Type Guards
// =============================================================================

/**
 * Check if card data is StrategyTypeCardData
 */
export function isStrategyTypeCard(data: CardData): data is StrategyTypeCardData {
  return 'options' in data && Array.isArray(data.options) && data.options.length > 0 && 'id' in data.options[0]
}

/**
 * Check if card data is StrategyConfigCardData
 */
export function isStrategyConfigCard(data: CardData): data is StrategyConfigCardData {
  return 'strategy_type' in data && 'params' in data
}

/**
 * Check if card data is QuickTradeCardData
 */
export function isQuickTradeCard(data: CardData): data is QuickTradeCardData {
  return 'symbol' in data && 'side' in data && 'margin' in data && 'leverage' in data
}

/**
 * Check if card data is ExecutionResultCardData
 */
export function isExecutionResultCard(data: CardData): data is ExecutionResultCardData {
  return 'success' in data && 'message' in data && !('question' in data)
}

/**
 * Check if card data is ClarificationCardData
 */
export function isClarificationCard(data: CardData): data is ClarificationCardData {
  return 'question' in data && 'options' in data
}

/**
 * Check if input is an ActionPayload
 */
export function isActionPayload(input: string | ActionPayload): input is ActionPayload {
  return typeof input === 'object' && 'action' in input && 'payload' in input
}
