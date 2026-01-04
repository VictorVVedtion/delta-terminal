/**
 * Conflict Detector - S07 条件冲突检测引擎
 *
 * 检测多因子策略中的条件冲突：矛盾、冗余、互斥
 */

import type {
  ConditionGroup,
  FactorCondition,
  Conflict,
  ConflictType,
  FactorType,
  ConditionOperator,
} from '@delta/common-types'

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * 展平条件组，提取所有因子条件
 */
export function flattenConditions(group: ConditionGroup): FactorCondition[] {
  const conditions: FactorCondition[] = []

  for (const child of group.children) {
    if ('logic' in child && 'children' in child) {
      // 递归处理嵌套组
      conditions.push(...flattenConditions(child as ConditionGroup))
    } else {
      conditions.push(child as FactorCondition)
    }
  }

  return conditions
}

/**
 * 按因子类型分组条件
 */
function groupByType(conditions: FactorCondition[]): Map<FactorType, FactorCondition[]> {
  const groups = new Map<FactorType, FactorCondition[]>()

  for (const condition of conditions) {
    if (!condition.enabled) continue

    const existing = groups.get(condition.type) || []
    existing.push(condition)
    groups.set(condition.type, existing)
  }

  return groups
}

/**
 * 判断两个数值范围是否矛盾（永不同时满足）
 */
function isContradictory(
  op1: ConditionOperator,
  val1: number,
  op2: ConditionOperator,
  val2: number
): boolean {
  // RSI > 70 AND RSI < 30 => 永不满足
  if (op1 === '>' && op2 === '<' && val1 >= val2) return true
  if (op1 === '<' && op2 === '>' && val1 <= val2) return true

  // RSI >= 70 AND RSI <= 30 => 永不满足
  if (op1 === '>=' && op2 === '<=' && val1 > val2) return true
  if (op1 === '<=' && op2 === '>=' && val1 < val2) return true

  // RSI = 70 AND RSI = 30 => 永不满足
  if (op1 === '=' && op2 === '=' && val1 !== val2) return true

  // RSI > 70 AND RSI = 30 => 永不满足
  if (op1 === '>' && op2 === '=' && val1 >= val2) return true
  if (op1 === '<' && op2 === '=' && val1 <= val2) return true

  return false
}

/**
 * 判断一个条件是否被另一个条件完全覆盖（冗余）
 */
function isRedundant(
  op1: ConditionOperator,
  val1: number,
  op2: ConditionOperator,
  val2: number
): boolean {
  // RSI > 50 AND RSI > 30 => RSI > 30 冗余
  if (op1 === '>' && op2 === '>' && val1 > val2) return true
  if (op1 === '<' && op2 === '<' && val1 < val2) return true

  // RSI >= 50 AND RSI >= 30 => RSI >= 30 冗余
  if (op1 === '>=' && op2 === '>=' && val1 > val2) return true
  if (op1 === '<=' && op2 === '<=' && val1 < val2) return true

  return false
}

// =============================================================================
// Conflict Detection Functions
// =============================================================================

/**
 * 检测矛盾条件 - 永不满足的条件组合
 */
function detectContradictions(conditions: FactorCondition[]): Conflict[] {
  const conflicts: Conflict[] = []
  const byType = groupByType(conditions)

  for (const [type, items] of byType) {
    if (items.length < 2) continue

    // 检测同类型指标的矛盾
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const c1 = items[i]
        const c2 = items[j]

        // 跳过交叉类操作符
        if (
          typeof c1.threshold !== 'number' ||
          typeof c2.threshold !== 'number'
        ) {
          continue
        }

        if (isContradictory(c1.operator, c1.threshold, c2.operator, c2.threshold)) {
          conflicts.push({
            type: 'contradiction',
            factors: [c1, c2],
            message: `${getFactorName(type)} 的条件 "${formatCondition(c1)}" 与 "${formatCondition(c2)}" 矛盾，永远不会同时满足`,
            suggestion: `建议移除其中一个条件，或使用 OR 逻辑组合`,
          })
        }
      }
    }
  }

  return conflicts
}

/**
 * 检测冗余条件 - 一个条件被另一个完全覆盖
 */
function detectRedundancies(conditions: FactorCondition[]): Conflict[] {
  const conflicts: Conflict[] = []
  const byType = groupByType(conditions)

  for (const [type, items] of byType) {
    if (items.length < 2) continue

    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const c1 = items[i]
        const c2 = items[j]

        if (
          typeof c1.threshold !== 'number' ||
          typeof c2.threshold !== 'number'
        ) {
          continue
        }

        // 检测 c2 是否被 c1 覆盖
        if (isRedundant(c1.operator, c1.threshold, c2.operator, c2.threshold)) {
          conflicts.push({
            type: 'redundancy',
            factors: [c1, c2],
            message: `${getFactorName(type)} 的条件 "${formatCondition(c2)}" 被 "${formatCondition(c1)}" 覆盖，属于冗余条件`,
            suggestion: `建议移除冗余条件 "${formatCondition(c2)}"`,
          })
        }

        // 检测 c1 是否被 c2 覆盖
        if (isRedundant(c2.operator, c2.threshold, c1.operator, c1.threshold)) {
          conflicts.push({
            type: 'redundancy',
            factors: [c2, c1],
            message: `${getFactorName(type)} 的条件 "${formatCondition(c1)}" 被 "${formatCondition(c2)}" 覆盖，属于冗余条件`,
            suggestion: `建议移除冗余条件 "${formatCondition(c1)}"`,
          })
        }
      }
    }
  }

  return conflicts
}

/**
 * 检测互斥条件 - 例如同时要求 RSI 上穿和下穿
 */
function detectMutualExclusions(conditions: FactorCondition[]): Conflict[] {
  const conflicts: Conflict[] = []
  const byType = groupByType(conditions)

  for (const [type, items] of byType) {
    if (items.length < 2) continue

    // 检测交叉类操作符的互斥
    const crossUp = items.filter((c) => c.operator === 'CROSS_UP')
    const crossDown = items.filter((c) => c.operator === 'CROSS_DOWN')

    if (crossUp.length > 0 && crossDown.length > 0) {
      conflicts.push({
        type: 'mutual_exclusion',
        factors: [...crossUp, ...crossDown],
        message: `${getFactorName(type)} 同时配置了金叉和死叉条件，在 AND 逻辑下永不满足`,
        suggestion: `建议使用 OR 逻辑组合这些条件`,
      })
    }

    // 检测突破类操作符的互斥
    const breakout = items.filter((c) => c.operator === 'BREAKOUT')
    const breakdown = items.filter((c) => c.operator === 'BREAKDOWN')

    if (breakout.length > 0 && breakdown.length > 0) {
      conflicts.push({
        type: 'mutual_exclusion',
        factors: [...breakout, ...breakdown],
        message: `同时配置了向上突破和向下突破条件，在 AND 逻辑下永不满足`,
        suggestion: `建议使用 OR 逻辑组合这些条件`,
      })
    }
  }

  return conflicts
}

// =============================================================================
// Format Helpers
// =============================================================================

function getFactorName(type: FactorType): string {
  const names: Record<FactorType, string> = {
    MA: '均线',
    EMA: '指数均线',
    MACD: 'MACD',
    ADX: 'ADX',
    RSI: 'RSI',
    KDJ: 'KDJ',
    CCI: 'CCI',
    WILLIAMS: '威廉指标',
    BOLL: '布林带',
    ATR: 'ATR',
    OBV: 'OBV',
    VOL_MA: '量均线',
    PRICE_BREAKOUT: '价格突破',
    KEY_LEVEL: '关键价位',
    TIME_RANGE: '时间范围',
    TIME_PERIODIC: '周期时间',
  }
  return names[type] || type
}

function formatCondition(condition: FactorCondition): string {
  const opSymbol: Record<ConditionOperator, string> = {
    '>': '>',
    '<': '<',
    '=': '=',
    '>=': '>=',
    '<=': '<=',
    CROSS_UP: '金叉',
    CROSS_DOWN: '死叉',
    BREAKOUT: '向上突破',
    BREAKDOWN: '向下突破',
  }

  if (condition.threshold === 'cross') {
    return opSymbol[condition.operator]
  }

  return `${opSymbol[condition.operator]} ${condition.threshold}`
}

// =============================================================================
// Main Detection Function
// =============================================================================

/**
 * 检测条件组中的所有冲突
 *
 * @param group - 条件组
 * @returns 冲突列表
 */
export function detectConflicts(group: ConditionGroup): Conflict[] {
  const conditions = flattenConditions(group)
  const enabledConditions = conditions.filter((c) => c.enabled)

  if (enabledConditions.length < 2) {
    return []
  }

  const conflicts: Conflict[] = [
    ...detectContradictions(enabledConditions),
    ...detectRedundancies(enabledConditions),
    ...detectMutualExclusions(enabledConditions),
  ]

  // 去重（基于涉及的因子 ID）
  const seen = new Set<string>()
  return conflicts.filter((conflict) => {
    const key = conflict.factors
      .map((f) => f.id)
      .sort()
      .join('-')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * 检测是否有严重冲突（会导致策略无法触发）
 */
export function hasCriticalConflicts(group: ConditionGroup): boolean {
  const conflicts = detectConflicts(group)
  return conflicts.some((c) => c.type === 'contradiction' || c.type === 'mutual_exclusion')
}

/**
 * 获取冲突摘要
 */
export function getConflictSummary(conflicts: Conflict[]): {
  contradictions: number
  redundancies: number
  mutualExclusions: number
  total: number
  hasCritical: boolean
} {
  const contradictions = conflicts.filter((c) => c.type === 'contradiction').length
  const redundancies = conflicts.filter((c) => c.type === 'redundancy').length
  const mutualExclusions = conflicts.filter((c) => c.type === 'mutual_exclusion').length

  return {
    contradictions,
    redundancies,
    mutualExclusions,
    total: conflicts.length,
    hasCritical: contradictions > 0 || mutualExclusions > 0,
  }
}
