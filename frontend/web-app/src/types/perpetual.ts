/**
 * Delta Terminal - 永续合约前端类型定义
 *
 * 基于 shared/common-types/src/perpetual.ts
 * 为前端使用优化
 */

// =============================================================================
// 基础枚举类型
// =============================================================================

/**
 * 保证金模式
 */
export type MarginMode = 'cross' | 'isolated'

/**
 * 持仓方向
 */
export type PositionSide = 'long' | 'short'

/**
 * 账户风险等级
 */
export type RiskLevel = 'safe' | 'warning' | 'danger' | 'liquidation'

/**
 * 支持的交易所
 */
export type PerpetualExchange = 'hyperliquid' | 'binance' | 'okx' | 'bybit' | 'bitget'

// =============================================================================
// 保证金相关类型
// =============================================================================

/**
 * 跨仓保证金摘要
 */
export interface CrossMarginSummary {
  /** 账户总价值 (含未实现盈亏) */
  accountValue: number
  /** 已使用保证金 */
  totalMarginUsed: number
  /** 总名义持仓价值 */
  totalNotionalPosition: number
  /** 原始 USD 余额 (不含未实现盈亏) */
  totalRawUsd: number
}

/**
 * 全保证金摘要
 */
export interface MarginSummary {
  accountValue: number
  totalMarginUsed: number
  totalNotionalPosition: number
  totalRawUsd: number
}

/**
 * 杠杆信息
 */
export interface LeverageInfo {
  /** 杠杆类型 */
  type: MarginMode
  /** 杠杆倍数 */
  value: number
  /** 原始 USD 价值 (逐仓保证金) */
  rawUsd?: number
}

// =============================================================================
// 资金费率相关
// =============================================================================

/**
 * 资金费用累计
 */
export interface CumulativeFunding {
  /** 累计资金费 (全部) */
  allTime: number
  /** 自上次变更以来 */
  sinceChange: number
  /** 自开仓以来 */
  sinceOpen: number
}

/**
 * 资金费率信息
 */
export interface FundingRate {
  coin: string
  fundingRate: number
  nextFundingTime: number
  predictedFundingRate?: number
}

// =============================================================================
// 永续合约持仓
// =============================================================================

/**
 * 永续合约持仓
 */
export interface PerpetualPosition {
  id: string
  accountId: string
  /** 交易对/币种 (如 "ETH", "BTC") */
  coin: string
  /** 完整交易对符号 (如 "ETH-PERP") */
  symbol: string

  // 持仓信息
  side: PositionSide
  /** 持仓数量 (正数) */
  size: number
  /** 持仓名义价值 (USD) */
  notionalValue: number

  // 价格信息
  entryPrice: number
  markPrice: number
  /** 强平价格 (null 表示无法计算或安全) */
  liquidationPrice: number | null

  // 杠杆与保证金
  leverage: LeverageInfo
  maxLeverage: number
  marginUsed: number
  initialMargin: number
  maintenanceMargin: number

  // 盈亏信息
  unrealizedPnl: number
  unrealizedPnlPercent: number
  /** 权益收益率 (ROE) */
  returnOnEquity: number

  // 资金费用
  cumulativeFunding?: CumulativeFunding

  // 止盈止损
  takeProfitPrice: number | null
  stopLossPrice: number | null

  // 时间戳
  openedAt: number
  updatedAt: number
}

// =============================================================================
// 永续合约账户
// =============================================================================

/**
 * 永续合约交易账户
 */
export interface PerpetualAccount {
  id: string
  userId: string
  exchangeAccountId: string
  exchange: PerpetualExchange
  walletAddress?: string

  // 账户价值
  totalEquity: number
  availableBalance: number
  withdrawable: number

  // 保证金信息
  crossMarginSummary: CrossMarginSummary
  marginSummary: MarginSummary
  crossMaintenanceMarginUsed: number

  // 风险指标
  marginRatio: number
  riskLevel: RiskLevel

  // 盈亏汇总
  totalUnrealizedPnl: number
  dailyRealizedPnl: number
  totalRealizedPnl: number

  // 持仓列表
  positions: PerpetualPosition[]

  // 时间戳
  updatedAt: number
}

// =============================================================================
// 操作请求类型
// =============================================================================

/**
 * 调整杠杆请求
 */
export interface AdjustLeverageRequest {
  accountId: string
  coin: string
  leverage: number
  isCross: boolean
}

/**
 * 调整逐仓保证金请求
 */
export interface AdjustMarginRequest {
  accountId: string
  coin: string
  amount: number
}

/**
 * 设置止盈止损请求
 */
export interface SetTpSlRequest {
  positionId: string
  takeProfitPrice: number | null
  stopLossPrice: number | null
}

/**
 * 平仓请求
 */
export interface ClosePositionRequest {
  positionId: string
  quantity: number | null
  orderType: 'market' | 'limit'
  limitPrice?: number
}

// =============================================================================
// WebSocket 事件类型
// =============================================================================

export interface AccountUpdateEvent {
  type: 'accountUpdate'
  data: {
    accountId: string
    totalEquity: number
    availableBalance: number
    marginRatio: number
    riskLevel: RiskLevel
    totalUnrealizedPnl: number
    timestamp: number
  }
}

export interface PositionUpdateEvent {
  type: 'positionUpdate'
  data: {
    accountId: string
    position: PerpetualPosition
    updateType: 'open' | 'update' | 'close' | 'liquidate'
    timestamp: number
  }
}

export interface FundingPaymentEvent {
  type: 'fundingPayment'
  data: {
    accountId: string
    coin: string
    fundingRate: number
    payment: number
    timestamp: number
  }
}

export interface LiquidationWarningEvent {
  type: 'liquidationWarning'
  data: {
    accountId: string
    positionId: string
    coin: string
    marginRatio: number
    distanceToLiquidation: number
    severity: 'warning' | 'danger' | 'critical'
    timestamp: number
  }
}

export type PerpetualEvent =
  | AccountUpdateEvent
  | PositionUpdateEvent
  | FundingPaymentEvent
  | LiquidationWarningEvent

// =============================================================================
// 常量定义
// =============================================================================

/**
 * 维持保证金率 (按币种)
 */
export const MAINTENANCE_MARGIN_RATES: Record<string, number> = {
  BTC: 0.004,
  ETH: 0.004,
  SOL: 0.005,
  ARB: 0.005,
  OP: 0.005,
  DOGE: 0.01,
  SHIB: 0.01,
  DEFAULT: 0.005,
}

/**
 * 风险等级阈值 (保证金率百分比)
 */
export const RISK_LEVEL_THRESHOLDS = {
  SAFE: 150,
  WARNING: 120,
  DANGER: 110,
  LIQUIDATION: 110,
}

/**
 * 最大杠杆限制 (按币种)
 */
export const MAX_LEVERAGE_LIMITS: Record<string, number> = {
  BTC: 125,
  ETH: 100,
  SOL: 50,
  ARB: 50,
  OP: 50,
  DOGE: 20,
  SHIB: 20,
  DEFAULT: 50,
}

// =============================================================================
// UI 辅助类型
// =============================================================================

/**
 * 风险等级配置
 */
export interface RiskLevelConfig {
  level: RiskLevel
  label: string
  color: string
  bgColor: string
  borderColor: string
}

/**
 * 风险等级配置映射
 */
export const RISK_LEVEL_CONFIGS: Record<RiskLevel, RiskLevelConfig> = {
  safe: {
    level: 'safe',
    label: '安全',
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    borderColor: 'border-green-200',
  },
  warning: {
    level: 'warning',
    label: '警告',
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    borderColor: 'border-yellow-200',
  },
  danger: {
    level: 'danger',
    label: '危险',
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    borderColor: 'border-orange-200',
  },
  liquidation: {
    level: 'liquidation',
    label: '强平风险',
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
  },
}

/**
 * 格式化金额
 */
export function formatMoney(value: number, decimals = 2): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
}

/**
 * 格式化百分比
 */
export function formatPercent(value: number, decimals = 2): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${value.toFixed(decimals)}%`
}

/**
 * 格式化数量
 */
export function formatQuantity(value: number, decimals = 4): string {
  return value.toFixed(decimals)
}
