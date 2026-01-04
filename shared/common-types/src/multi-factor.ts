/**
 * Multi-Factor Strategy Types - S07 多因子策略构建
 *
 * 支持组合多个技术指标并配置各因子权重的策略类型定义
 */

// =============================================================================
// 因子类型定义
// =============================================================================

/** 因子类型 - 支持的技术指标 */
export type FactorType =
  // 趋势指标
  | 'MA'           // 移动平均线
  | 'EMA'          // 指数移动平均线
  | 'MACD'         // 指数平滑异同移动平均线
  | 'ADX'          // 平均趋向指数
  // 动量指标
  | 'RSI'          // 相对强弱指数
  | 'KDJ'          // 随机指标
  | 'CCI'          // 商品通道指数
  | 'WILLIAMS'     // 威廉指标
  // 波动指标
  | 'BOLL'         // 布林带
  | 'ATR'          // 真实波动幅度均值
  // 成交量指标
  | 'OBV'          // 能量潮
  | 'VOL_MA'       // 成交量均线
  // 价格形态
  | 'PRICE_BREAKOUT' // 突破前高/低
  | 'KEY_LEVEL'      // 关键价位
  // 时间条件
  | 'TIME_RANGE'     // 特定时段
  | 'TIME_PERIODIC'  // 周期性

/** 因子类别 */
export type FactorCategory =
  | 'trend'      // 趋势指标
  | 'momentum'   // 动量指标
  | 'volatility' // 波动指标
  | 'volume'     // 成交量
  | 'pattern'    // 价格形态
  | 'time'       // 时间条件

/** 因子类型与类别映射 */
export const FACTOR_CATEGORY_MAP: Record<FactorType, FactorCategory> = {
  MA: 'trend',
  EMA: 'trend',
  MACD: 'trend',
  ADX: 'trend',
  RSI: 'momentum',
  KDJ: 'momentum',
  CCI: 'momentum',
  WILLIAMS: 'momentum',
  BOLL: 'volatility',
  ATR: 'volatility',
  OBV: 'volume',
  VOL_MA: 'volume',
  PRICE_BREAKOUT: 'pattern',
  KEY_LEVEL: 'pattern',
  TIME_RANGE: 'time',
  TIME_PERIODIC: 'time',
}

// =============================================================================
// 操作符定义
// =============================================================================

/** 条件操作符 */
export type ConditionOperator =
  // 数值比较
  | '>'          // 大于
  | '<'          // 小于
  | '='          // 等于
  | '>='         // 大于等于
  | '<='         // 小于等于
  // 交叉信号
  | 'CROSS_UP'   // 金叉 (向上穿越)
  | 'CROSS_DOWN' // 死叉 (向下穿越)
  // 突破信号
  | 'BREAKOUT'   // 向上突破
  | 'BREAKDOWN'  // 向下突破

// =============================================================================
// 因子参数定义
// =============================================================================

/** MA 参数 */
export interface MAParams {
  period: number  // 周期 (5-200)
  source: 'close' | 'open' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4'
}

/** EMA 参数 */
export interface EMAParams {
  period: number  // 周期 (5-200)
  source: 'close' | 'open' | 'high' | 'low'
}

/** MACD 参数 */
export interface MACDParams {
  fastPeriod: number    // 快线周期 (默认 12)
  slowPeriod: number    // 慢线周期 (默认 26)
  signalPeriod: number  // 信号线周期 (默认 9)
}

/** ADX 参数 */
export interface ADXParams {
  period: number  // 周期 (默认 14)
}

/** RSI 参数 */
export interface RSIParams {
  period: number  // 周期 (默认 14)
}

/** KDJ 参数 */
export interface KDJParams {
  kPeriod: number  // K 周期 (默认 9)
  dPeriod: number  // D 周期 (默认 3)
  jPeriod: number  // J 周期 (默认 3)
}

/** CCI 参数 */
export interface CCIParams {
  period: number  // 周期 (默认 20)
}

/** Williams 参数 */
export interface WilliamsParams {
  period: number  // 周期 (默认 14)
}

/** 布林带参数 */
export interface BOLLParams {
  period: number  // 周期 (默认 20)
  stdDev: number  // 标准差倍数 (默认 2)
}

/** ATR 参数 */
export interface ATRParams {
  period: number  // 周期 (默认 14)
}

/** OBV 参数 */
export interface OBVParams {
  // OBV 无需额外参数
}

/** 成交量均线参数 */
export interface VolMAParams {
  period: number  // 周期
}

/** 价格突破参数 */
export interface PriceBreakoutParams {
  lookbackPeriod: number  // 回看周期
  direction: 'high' | 'low' | 'both'
}

/** 关键价位参数 */
export interface KeyLevelParams {
  price: number  // 价位
  direction: 'above' | 'below' | 'cross'
}

/** 时间范围参数 */
export interface TimeRangeParams {
  startHour: number   // 开始小时 (0-23)
  startMinute: number // 开始分钟 (0-59)
  endHour: number     // 结束小时 (0-23)
  endMinute: number   // 结束分钟 (0-59)
  timezone: string    // 时区 (如 'UTC', 'Asia/Shanghai')
}

/** 周期性时间参数 */
export interface TimePeriodicParams {
  type: 'weekly' | 'monthly'
  days?: number[]      // 周几 (1-7) 或 几号 (1-31)
}

/** 因子参数联合类型 */
export type FactorParams =
  | MAParams
  | EMAParams
  | MACDParams
  | ADXParams
  | RSIParams
  | KDJParams
  | CCIParams
  | WilliamsParams
  | BOLLParams
  | ATRParams
  | OBVParams
  | VolMAParams
  | PriceBreakoutParams
  | KeyLevelParams
  | TimeRangeParams
  | TimePeriodicParams

// =============================================================================
// 因子条件定义
// =============================================================================

/** 因子条件 */
export interface FactorCondition {
  id: string              // 唯一标识
  type: FactorType        // 指标类型
  params: FactorParams    // 指标参数
  operator: ConditionOperator  // 比较操作符
  threshold: number | 'cross'  // 阈值或交叉信号
  enabled: boolean        // 是否启用
  weight: number          // 权重 (0-100)
  locked?: boolean        // 权重是否锁定
}

/** 条件组 (支持嵌套) */
export interface ConditionGroup {
  id: string
  logic: 'AND' | 'OR'
  children: (FactorCondition | ConditionGroup)[]
  collapsed?: boolean     // 是否折叠
}

/** 判断是否为条件组 */
export function isConditionGroup(item: FactorCondition | ConditionGroup): item is ConditionGroup {
  return 'logic' in item && 'children' in item
}

// =============================================================================
// 多因子策略配置
// =============================================================================

/** 权重模式 */
export type WeightMode = 'equal' | 'custom' | 'template'

/** 权重模板 ID */
export type WeightTemplateId = 'trend' | 'momentum' | 'balanced' | 'volatility'

/** 多因子策略配置 */
export interface MultiFactorStrategy {
  id: string
  name: string
  description?: string
  rootCondition: ConditionGroup
  triggerScore: number        // 触发阈值 (0-100)
  weightMode: WeightMode
  templateId?: WeightTemplateId
  createdAt?: string
  updatedAt?: string
}

// =============================================================================
// 权重模板定义
// =============================================================================

/** 权重模板 */
export interface WeightTemplate {
  id: WeightTemplateId
  name: string
  description: string
  weights: Partial<Record<FactorType, number>>
}

/** 预设权重模板 */
export const WEIGHT_TEMPLATES: WeightTemplate[] = [
  {
    id: 'trend',
    name: '趋势型',
    description: '适合单边趋势行情，侧重趋势指标',
    weights: {
      MA: 25, EMA: 15, MACD: 20, ADX: 10,
      RSI: 10, BOLL: 10, VOL_MA: 10
    }
  },
  {
    id: 'momentum',
    name: '动量型',
    description: '适合震荡行情，侧重超买超卖信号',
    weights: {
      RSI: 25, KDJ: 20, CCI: 15,
      MA: 10, MACD: 10, BOLL: 10, VOL_MA: 10
    }
  },
  {
    id: 'balanced',
    name: '均衡型',
    description: '各指标权重相等，适合通用场景',
    weights: {} // 自动平均分配
  },
  {
    id: 'volatility',
    name: '波动型',
    description: '侧重波动率指标，适合突破策略',
    weights: {
      BOLL: 30, ATR: 20,
      PRICE_BREAKOUT: 20, MA: 15, VOL_MA: 15
    }
  }
]

// =============================================================================
// 冲突检测类型
// =============================================================================

/** 冲突类型 */
export type ConflictType =
  | 'contradiction'  // 矛盾条件 (永不满足)
  | 'redundancy'     // 冗余条件
  | 'mutual_exclusion' // 互斥条件

/** 冲突信息 */
export interface Conflict {
  type: ConflictType
  factors: FactorCondition[]
  message: string
  suggestion?: string
}

// =============================================================================
// 评分与信号类型
// =============================================================================

/** 因子评分结果 */
export interface FactorScore {
  factorId: string
  type: FactorType
  signal: 0 | 1        // 0=不满足, 1=满足
  weight: number
  contribution: number // 对总分的贡献
  value?: number       // 当前指标值
}

/** 综合评分结果 */
export interface CompositeScore {
  totalScore: number   // 综合评分 (0-100)
  triggered: boolean   // 是否触发阈值
  threshold: number    // 触发阈值
  factorScores: FactorScore[]
  timestamp: number
}

/** 信号统计 */
export interface SignalStats {
  period: '30d' | '90d' | '180d'
  signalCount: number
  avgPerMonth: number
  distribution: {
    month: string
    count: number
  }[]
  warning?: 'too_frequent' | 'too_rare' | null
}

// =============================================================================
// 因子贡献度分析
// =============================================================================

/** 因子贡献度 */
export interface FactorContribution {
  factorType: FactorType
  totalContribution: number  // 总贡献百分比
  accuracy: number           // 信号准确率
  signalCount: number        // 信号次数
  profitContribution: number // 收益贡献
  rank: number               // 有效性排名
}

/** 贡献度分析报告 */
export interface ContributionReport {
  strategyId: string
  period: string
  contributions: FactorContribution[]
  bestPerformer: FactorType
  worstPerformer: FactorType
  recommendations: string[]
}

// =============================================================================
// 因子元数据
// =============================================================================

/** 因子元数据 */
export interface FactorMetadata {
  type: FactorType
  name: string
  category: FactorCategory
  description: string
  defaultParams: FactorParams
  paramLabels: Record<string, string>
  paramRanges?: Record<string, { min: number; max: number; step?: number }>
}

/** 因子元数据列表 */
export const FACTOR_METADATA: FactorMetadata[] = [
  {
    type: 'MA',
    name: '移动平均线',
    category: 'trend',
    description: '简单移动平均线，用于判断趋势方向',
    defaultParams: { period: 20, source: 'close' } as MAParams,
    paramLabels: { period: '周期', source: '数据源' },
    paramRanges: { period: { min: 5, max: 200, step: 1 } }
  },
  {
    type: 'EMA',
    name: '指数移动平均线',
    category: 'trend',
    description: '指数加权移动平均线，对近期价格更敏感',
    defaultParams: { period: 20, source: 'close' } as EMAParams,
    paramLabels: { period: '周期', source: '数据源' },
    paramRanges: { period: { min: 5, max: 200, step: 1 } }
  },
  {
    type: 'MACD',
    name: 'MACD',
    category: 'trend',
    description: '指数平滑异同移动平均线，用于判断趋势和动量',
    defaultParams: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 } as MACDParams,
    paramLabels: { fastPeriod: '快线周期', slowPeriod: '慢线周期', signalPeriod: '信号线周期' },
    paramRanges: {
      fastPeriod: { min: 5, max: 50 },
      slowPeriod: { min: 10, max: 100 },
      signalPeriod: { min: 3, max: 20 }
    }
  },
  {
    type: 'ADX',
    name: '平均趋向指数',
    category: 'trend',
    description: '衡量趋势强度的指标',
    defaultParams: { period: 14 } as ADXParams,
    paramLabels: { period: '周期' },
    paramRanges: { period: { min: 7, max: 50 } }
  },
  {
    type: 'RSI',
    name: '相对强弱指数',
    category: 'momentum',
    description: '衡量超买超卖的动量指标',
    defaultParams: { period: 14 } as RSIParams,
    paramLabels: { period: '周期' },
    paramRanges: { period: { min: 5, max: 50 } }
  },
  {
    type: 'KDJ',
    name: '随机指标',
    category: 'momentum',
    description: '综合动量、超买超卖的随机指标',
    defaultParams: { kPeriod: 9, dPeriod: 3, jPeriod: 3 } as KDJParams,
    paramLabels: { kPeriod: 'K周期', dPeriod: 'D周期', jPeriod: 'J周期' },
    paramRanges: {
      kPeriod: { min: 5, max: 30 },
      dPeriod: { min: 2, max: 10 },
      jPeriod: { min: 2, max: 10 }
    }
  },
  {
    type: 'CCI',
    name: '商品通道指数',
    category: 'momentum',
    description: '衡量价格偏离程度的指标',
    defaultParams: { period: 20 } as CCIParams,
    paramLabels: { period: '周期' },
    paramRanges: { period: { min: 10, max: 50 } }
  },
  {
    type: 'WILLIAMS',
    name: '威廉指标',
    category: 'momentum',
    description: '衡量超买超卖的动量指标',
    defaultParams: { period: 14 } as WilliamsParams,
    paramLabels: { period: '周期' },
    paramRanges: { period: { min: 7, max: 50 } }
  },
  {
    type: 'BOLL',
    name: '布林带',
    category: 'volatility',
    description: '基于标准差的波动通道',
    defaultParams: { period: 20, stdDev: 2 } as BOLLParams,
    paramLabels: { period: '周期', stdDev: '标准差倍数' },
    paramRanges: {
      period: { min: 10, max: 50 },
      stdDev: { min: 1, max: 4, step: 0.5 }
    }
  },
  {
    type: 'ATR',
    name: '真实波动幅度均值',
    category: 'volatility',
    description: '衡量价格波动程度的指标',
    defaultParams: { period: 14 } as ATRParams,
    paramLabels: { period: '周期' },
    paramRanges: { period: { min: 7, max: 50 } }
  },
  {
    type: 'OBV',
    name: '能量潮',
    category: 'volume',
    description: '基于成交量的趋势确认指标',
    defaultParams: {} as OBVParams,
    paramLabels: {}
  },
  {
    type: 'VOL_MA',
    name: '成交量均线',
    category: 'volume',
    description: '成交量移动平均线',
    defaultParams: { period: 20 } as VolMAParams,
    paramLabels: { period: '周期' },
    paramRanges: { period: { min: 5, max: 100 } }
  },
  {
    type: 'PRICE_BREAKOUT',
    name: '价格突破',
    category: 'pattern',
    description: '突破前期高点或低点',
    defaultParams: { lookbackPeriod: 20, direction: 'high' } as PriceBreakoutParams,
    paramLabels: { lookbackPeriod: '回看周期', direction: '突破方向' }
  },
  {
    type: 'KEY_LEVEL',
    name: '关键价位',
    category: 'pattern',
    description: '自定义关键价位',
    defaultParams: { price: 0, direction: 'cross' } as KeyLevelParams,
    paramLabels: { price: '价位', direction: '方向' }
  },
  {
    type: 'TIME_RANGE',
    name: '时间范围',
    category: 'time',
    description: '在特定时间段内触发',
    defaultParams: { startHour: 9, startMinute: 0, endHour: 17, endMinute: 0, timezone: 'UTC' } as TimeRangeParams,
    paramLabels: { startHour: '开始时', startMinute: '开始分', endHour: '结束时', endMinute: '结束分', timezone: '时区' }
  },
  {
    type: 'TIME_PERIODIC',
    name: '周期性时间',
    category: 'time',
    description: '在特定周几或日期触发',
    defaultParams: { type: 'weekly', days: [1, 2, 3, 4, 5] } as TimePeriodicParams,
    paramLabels: { type: '周期类型', days: '日期' }
  }
]

/** 根据类型获取因子元数据 */
export function getFactorMetadata(type: FactorType): FactorMetadata | undefined {
  return FACTOR_METADATA.find(m => m.type === type)
}

/** 根据类别获取因子列表 */
export function getFactorsByCategory(category: FactorCategory): FactorMetadata[] {
  return FACTOR_METADATA.filter(m => m.category === category)
}
