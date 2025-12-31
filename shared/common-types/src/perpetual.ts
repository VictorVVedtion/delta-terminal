/**
 * Delta Terminal - 永续合约类型定义
 *
 * 基于 Hyperliquid clearinghouseState API 模型设计
 * 支持永续合约账户、仓位、保证金管理
 */

import { z } from 'zod'

// =============================================================================
// 基础枚举类型
// =============================================================================

/**
 * 保证金模式
 */
export const MarginMode = {
  CROSS: 'cross',
  ISOLATED: 'isolated',
} as const

export type MarginMode = (typeof MarginMode)[keyof typeof MarginMode]

/**
 * 持仓方向
 */
export const PositionSide = {
  LONG: 'long',
  SHORT: 'short',
} as const

export type PositionSide = (typeof PositionSide)[keyof typeof PositionSide]

/**
 * 账户风险等级
 */
export const RiskLevel = {
  SAFE: 'safe',           // > 150% 保证金率
  WARNING: 'warning',     // 120% - 150%
  DANGER: 'danger',       // 110% - 120%
  LIQUIDATION: 'liquidation', // < 110%
} as const

export type RiskLevel = (typeof RiskLevel)[keyof typeof RiskLevel]

/**
 * 支持的交易所
 */
export const PerpetualExchange = {
  HYPERLIQUID: 'hyperliquid',
  BINANCE: 'binance',
  OKX: 'okx',
  BYBIT: 'bybit',
  BITGET: 'bitget',
} as const

export type PerpetualExchange = (typeof PerpetualExchange)[keyof typeof PerpetualExchange]

// =============================================================================
// 保证金相关类型
// =============================================================================

/**
 * 跨仓保证金摘要
 * 对应 Hyperliquid crossMarginSummary
 */
export const CrossMarginSummarySchema = z.object({
  /** 账户总价值 (含未实现盈亏) */
  accountValue: z.number(),
  /** 已使用保证金 */
  totalMarginUsed: z.number(),
  /** 总名义持仓价值 */
  totalNotionalPosition: z.number(),
  /** 原始 USD 余额 (不含未实现盈亏) */
  totalRawUsd: z.number(),
})

export type CrossMarginSummary = z.infer<typeof CrossMarginSummarySchema>

/**
 * 全保证金摘要 (跨仓 + 逐仓)
 * 对应 Hyperliquid marginSummary
 */
export const MarginSummarySchema = z.object({
  /** 账户总价值 */
  accountValue: z.number(),
  /** 总使用保证金 */
  totalMarginUsed: z.number(),
  /** 总名义持仓价值 */
  totalNotionalPosition: z.number(),
  /** 原始 USD 余额 */
  totalRawUsd: z.number(),
})

export type MarginSummary = z.infer<typeof MarginSummarySchema>

/**
 * 杠杆信息
 * 对应 Hyperliquid position.leverage
 */
export const LeverageInfoSchema = z.object({
  /** 杠杆类型 */
  type: z.enum(['cross', 'isolated']),
  /** 杠杆倍数 */
  value: z.number().int().min(1).max(125),
  /** 原始 USD 价值 (逐仓保证金) */
  rawUsd: z.number().optional(),
})

export type LeverageInfo = z.infer<typeof LeverageInfoSchema>

// =============================================================================
// 资金费率相关
// =============================================================================

/**
 * 资金费用累计
 * 对应 Hyperliquid position.cumFunding
 */
export const CumulativeFundingSchema = z.object({
  /** 累计资金费 (全部) */
  allTime: z.number(),
  /** 自上次变更以来 */
  sinceChange: z.number(),
  /** 自开仓以来 */
  sinceOpen: z.number(),
})

export type CumulativeFunding = z.infer<typeof CumulativeFundingSchema>

/**
 * 资金费率信息
 */
export const FundingRateSchema = z.object({
  /** 交易对 */
  coin: z.string(),
  /** 当前资金费率 */
  fundingRate: z.number(),
  /** 下次结算时间 (毫秒时间戳) */
  nextFundingTime: z.number(),
  /** 预估下次资金费率 */
  predictedFundingRate: z.number().optional(),
})

export type FundingRate = z.infer<typeof FundingRateSchema>

// =============================================================================
// 永续合约持仓
// =============================================================================

/**
 * 永续合约持仓
 * 基于 Hyperliquid assetPositions 模型
 */
export const PerpetualPositionSchema = z.object({
  /** 持仓 ID */
  id: z.string(),
  /** 账户 ID */
  accountId: z.string(),
  /** 交易对/币种 (如 "ETH", "BTC") */
  coin: z.string(),
  /** 完整交易对符号 (如 "ETH-PERP", "BTCUSDT") */
  symbol: z.string(),

  // ===== 持仓信息 =====
  /** 持仓方向 */
  side: z.enum(['long', 'short']),
  /** 持仓数量 (正数) */
  size: z.number().positive(),
  /** 持仓名义价值 (USD) */
  notionalValue: z.number(),

  // ===== 价格信息 =====
  /** 开仓均价 */
  entryPrice: z.number().positive(),
  /** 当前标记价格 */
  markPrice: z.number().positive(),
  /** 强平价格 (null 表示无法计算或安全) */
  liquidationPrice: z.number().positive().nullable(),

  // ===== 杠杆与保证金 =====
  /** 杠杆信息 */
  leverage: LeverageInfoSchema,
  /** 最大可用杠杆 */
  maxLeverage: z.number().int().min(1).max(125),
  /** 已使用保证金 */
  marginUsed: z.number().nonnegative(),
  /** 初始保证金 = notionalValue / leverage */
  initialMargin: z.number().nonnegative(),
  /** 维持保证金 */
  maintenanceMargin: z.number().nonnegative(),

  // ===== 盈亏信息 =====
  /** 未实现盈亏 (USD) */
  unrealizedPnl: z.number(),
  /** 未实现盈亏百分比 */
  unrealizedPnlPercent: z.number(),
  /** 权益收益率 (ROE) = unrealizedPnl / initialMargin */
  returnOnEquity: z.number(),

  // ===== 资金费用 =====
  /** 累计资金费用 */
  cumulativeFunding: CumulativeFundingSchema.optional(),

  // ===== 止盈止损 =====
  /** 止盈价格 */
  takeProfitPrice: z.number().positive().nullable(),
  /** 止损价格 */
  stopLossPrice: z.number().positive().nullable(),

  // ===== 时间戳 =====
  /** 开仓时间 (毫秒) */
  openedAt: z.number(),
  /** 最后更新时间 (毫秒) */
  updatedAt: z.number(),
})

export type PerpetualPosition = z.infer<typeof PerpetualPositionSchema>

// =============================================================================
// 永续合约账户
// =============================================================================

/**
 * 永续合约交易账户
 * 基于 Hyperliquid clearinghouseState 模型
 */
export const PerpetualAccountSchema = z.object({
  /** 账户 ID */
  id: z.string(),
  /** 用户 ID */
  userId: z.string(),
  /** 交易所账户 ID (关联 ExchangeAccount) */
  exchangeAccountId: z.string(),
  /** 交易所类型 */
  exchange: z.enum(['hyperliquid', 'binance', 'okx', 'bybit', 'bitget']),
  /** 钱包地址 (Hyperliquid 等 DEX) */
  walletAddress: z.string().optional(),

  // ===== 账户价值 =====
  /** 账户总权益 (= 余额 + 未实现盈亏) */
  totalEquity: z.number(),
  /** 可用余额 (可开仓) */
  availableBalance: z.number(),
  /** 可提取金额 */
  withdrawable: z.number(),

  // ===== 保证金信息 =====
  /** 跨仓保证金摘要 */
  crossMarginSummary: CrossMarginSummarySchema,
  /** 全保证金摘要 (跨+逐仓) */
  marginSummary: MarginSummarySchema,
  /** 跨仓维持保证金已用 */
  crossMaintenanceMarginUsed: z.number(),

  // ===== 风险指标 =====
  /** 保证金率 = 账户权益 / 总保证金要求 * 100 */
  marginRatio: z.number(),
  /** 风险等级 */
  riskLevel: z.enum(['safe', 'warning', 'danger', 'liquidation']),

  // ===== 盈亏汇总 =====
  /** 未实现盈亏总计 */
  totalUnrealizedPnl: z.number(),
  /** 今日已实现盈亏 */
  dailyRealizedPnl: z.number(),
  /** 累计已实现盈亏 */
  totalRealizedPnl: z.number(),

  // ===== 持仓列表 =====
  /** 所有持仓 */
  positions: z.array(PerpetualPositionSchema),

  // ===== 时间戳 =====
  /** 最后更新时间 (毫秒) */
  updatedAt: z.number(),
})

export type PerpetualAccount = z.infer<typeof PerpetualAccountSchema>

// =============================================================================
// 账户操作相关
// =============================================================================

/**
 * 调整杠杆请求
 */
export const AdjustLeverageRequestSchema = z.object({
  /** 账户 ID */
  accountId: z.string(),
  /** 交易对 */
  coin: z.string(),
  /** 新杠杆倍数 */
  leverage: z.number().int().min(1).max(125),
  /** 是否使用跨仓 */
  isCross: z.boolean(),
})

export type AdjustLeverageRequest = z.infer<typeof AdjustLeverageRequestSchema>

/**
 * 调整逐仓保证金请求
 */
export const AdjustMarginRequestSchema = z.object({
  /** 账户 ID */
  accountId: z.string(),
  /** 交易对 */
  coin: z.string(),
  /** 调整金额 (正数增加，负数减少) */
  amount: z.number(),
})

export type AdjustMarginRequest = z.infer<typeof AdjustMarginRequestSchema>

/**
 * 设置止盈止损请求
 */
export const SetTpSlRequestSchema = z.object({
  /** 持仓 ID */
  positionId: z.string(),
  /** 止盈价格 (null 取消) */
  takeProfitPrice: z.number().positive().nullable(),
  /** 止损价格 (null 取消) */
  stopLossPrice: z.number().positive().nullable(),
})

export type SetTpSlRequest = z.infer<typeof SetTpSlRequestSchema>

/**
 * 平仓请求
 */
export const ClosePositionRequestSchema = z.object({
  /** 持仓 ID */
  positionId: z.string(),
  /** 平仓数量 (null 表示全部平仓) */
  quantity: z.number().positive().nullable(),
  /** 订单类型 */
  orderType: z.enum(['market', 'limit']),
  /** 限价 (限价单必填) */
  limitPrice: z.number().positive().optional(),
})

export type ClosePositionRequest = z.infer<typeof ClosePositionRequestSchema>

// =============================================================================
// WebSocket 事件类型
// =============================================================================

/**
 * 账户更新事件
 */
export const AccountUpdateEventSchema = z.object({
  type: z.literal('accountUpdate'),
  data: z.object({
    accountId: z.string(),
    totalEquity: z.number(),
    availableBalance: z.number(),
    marginRatio: z.number(),
    riskLevel: z.enum(['safe', 'warning', 'danger', 'liquidation']),
    totalUnrealizedPnl: z.number(),
    timestamp: z.number(),
  }),
})

export type AccountUpdateEvent = z.infer<typeof AccountUpdateEventSchema>

/**
 * 持仓更新事件
 */
export const PositionUpdateEventSchema = z.object({
  type: z.literal('positionUpdate'),
  data: z.object({
    accountId: z.string(),
    position: PerpetualPositionSchema,
    updateType: z.enum(['open', 'update', 'close', 'liquidate']),
    timestamp: z.number(),
  }),
})

export type PositionUpdateEvent = z.infer<typeof PositionUpdateEventSchema>

/**
 * 资金费结算事件
 */
export const FundingPaymentEventSchema = z.object({
  type: z.literal('fundingPayment'),
  data: z.object({
    accountId: z.string(),
    coin: z.string(),
    fundingRate: z.number(),
    /** 正=收到, 负=支付 */
    payment: z.number(),
    timestamp: z.number(),
  }),
})

export type FundingPaymentEvent = z.infer<typeof FundingPaymentEventSchema>

/**
 * 强平预警事件
 */
export const LiquidationWarningEventSchema = z.object({
  type: z.literal('liquidationWarning'),
  data: z.object({
    accountId: z.string(),
    positionId: z.string(),
    coin: z.string(),
    marginRatio: z.number(),
    distanceToLiquidation: z.number(),
    severity: z.enum(['warning', 'danger', 'critical']),
    timestamp: z.number(),
  }),
})

export type LiquidationWarningEvent = z.infer<typeof LiquidationWarningEventSchema>

/**
 * 所有永续合约事件类型
 */
export type PerpetualEvent =
  | AccountUpdateEvent
  | PositionUpdateEvent
  | FundingPaymentEvent
  | LiquidationWarningEvent

// =============================================================================
// 计算辅助函数类型
// =============================================================================

/**
 * 保证金计算参数
 */
export interface MarginCalculationParams {
  /** 持仓数量 */
  size: number
  /** 标记价格 */
  markPrice: number
  /** 杠杆倍数 */
  leverage: number
  /** 最大杠杆 (用于计算维持保证金率) */
  maxLeverage: number
}

/**
 * 爆仓价计算参数
 */
export interface LiquidationPriceParams {
  /** 入场价 */
  entryPrice: number
  /** 杠杆倍数 */
  leverage: number
  /** 持仓方向 */
  side: PositionSide
  /** 维持保证金率 (如 0.004 = 0.4%) */
  maintenanceMarginRate: number
  /** 账户权益 (跨仓模式) */
  accountEquity?: number
  /** 其他仓位的未实现盈亏 (跨仓模式) */
  otherPositionsPnl?: number
}

/**
 * 未实现盈亏计算参数
 */
export interface UnrealizedPnlParams {
  /** 持仓方向 */
  side: PositionSide
  /** 入场价 */
  entryPrice: number
  /** 标记价格 */
  markPrice: number
  /** 持仓数量 */
  size: number
  /** 杠杆倍数 (用于计算 ROE) */
  leverage: number
}

/**
 * 未实现盈亏计算结果
 */
export interface UnrealizedPnlResult {
  /** 未实现盈亏 (USD) */
  pnl: number
  /** 未实现盈亏百分比 */
  pnlPercent: number
  /** 权益收益率 (ROE) */
  roe: number
}

// =============================================================================
// 常量定义
// =============================================================================

/**
 * 维持保证金率 (按币种)
 */
export const MAINTENANCE_MARGIN_RATES: Record<string, number> = {
  BTC: 0.004,  // 0.4%
  ETH: 0.004,  // 0.4%
  SOL: 0.005,  // 0.5%
  ARB: 0.005,  // 0.5%
  OP: 0.005,   // 0.5%
  DOGE: 0.01,  // 1.0%
  SHIB: 0.01,  // 1.0%
  DEFAULT: 0.005, // 默认 0.5%
}

/**
 * 风险等级阈值 (保证金率百分比)
 */
export const RISK_LEVEL_THRESHOLDS = {
  SAFE: 150,        // > 150% 安全
  WARNING: 120,     // 120% - 150% 警告
  DANGER: 110,      // 110% - 120% 危险
  LIQUIDATION: 110, // < 110% 强平风险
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
