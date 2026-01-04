/**
 * Performance Monitor Service - S76 策略性能预警系统
 *
 * 功能：
 * - 性能衰退自动检测
 * - 多维度衰退指标分析
 * - 预警灵敏度配置
 * - 自动诊断报告生成
 */

import { PrismaClient, Prisma } from '@prisma/client'
import type { Decimal } from '@prisma/client/runtime/library'

const prisma = new PrismaClient()

// =============================================================================
// Types
// =============================================================================

/** 衰退类型 */
export type DecayType =
  | 'win_rate'
  | 'return'
  | 'sharpe'
  | 'drawdown'
  | 'signal_freq'

/** 衰退严重程度 */
export type DecaySeverity = 'low' | 'medium' | 'high' | 'critical'

/** 预警状态 */
export type AlertStatus = 'pending' | 'acknowledged' | 'resolved' | 'ignored'

/** 灵敏度级别 */
export type SensitivityLevel = 'low' | 'medium' | 'high'

/** 衰退检测结果 */
export interface DecayDetectionResult {
  type: DecayType
  detected: boolean
  severity: DecaySeverity
  currentValue: number
  historicalValue: number
  changePercent: number
  detectedAt: Date
  message: string
}

/** 性能预警 */
export interface PerformanceAlert {
  id?: string
  strategyId: string
  userId: string
  alertType: DecayType
  severity: DecaySeverity
  status: AlertStatus
  metrics: DecayDetectionResult
  diagnosis?: DiagnosticReport
  createdAt: Date
  acknowledgedAt?: Date
  resolvedAt?: Date
}

/** 诊断报告 */
export interface DiagnosticReport {
  summary: string
  performanceChanges: {
    metric: string
    current: number | string
    historical: number | string
    change: string
  }[]
  possibleCauses: string[]
  recommendations: {
    action: string
    priority: 'high' | 'medium' | 'low'
    expectedImprovement: string
  }[]
  generatedAt: Date
}

/** 灵敏度阈值配置 */
export interface SensitivityThresholds {
  winRateDecline: number
  returnShortfall: number
  sharpeNegativeDays: number
  drawdownExceed: number
  signalFreqDeviation: number
}

// =============================================================================
// Configuration
// =============================================================================

/** 灵敏度阈值配置 */
const SENSITIVITY_CONFIGS: Record<SensitivityLevel, SensitivityThresholds> = {
  high: {
    winRateDecline: 0.10,      // 胜率下降 10%
    returnShortfall: 0.30,     // 收益不足预期 30%
    sharpeNegativeDays: 2,     // 夏普转负 2 天
    drawdownExceed: 1.0,       // 超过历史最大回撤
    signalFreqDeviation: 2.0,  // 信号频率偏离 2 倍标准差
  },
  medium: {
    winRateDecline: 0.20,
    returnShortfall: 0.50,
    sharpeNegativeDays: 3,
    drawdownExceed: 1.0,
    signalFreqDeviation: 2.5,
  },
  low: {
    winRateDecline: 0.35,
    returnShortfall: 0.70,
    sharpeNegativeDays: 5,
    drawdownExceed: 1.2,
    signalFreqDeviation: 3.0,
  },
}

// =============================================================================
// Helper Functions
// =============================================================================

function toNumber(value: Decimal | null | undefined): number {
  if (value === null || value === undefined) return 0
  return Number(value)
}

function getSeverityFromChange(changePercent: number): DecaySeverity {
  const absChange = Math.abs(changePercent)
  if (absChange >= 50) return 'critical'
  if (absChange >= 30) return 'high'
  if (absChange >= 15) return 'medium'
  return 'low'
}

function getOverallSeverity(results: DecayDetectionResult[]): DecaySeverity {
  const severityOrder: DecaySeverity[] = ['low', 'medium', 'high', 'critical']
  let maxSeverity: DecaySeverity = 'low'

  for (const result of results) {
    if (severityOrder.indexOf(result.severity) > severityOrder.indexOf(maxSeverity)) {
      maxSeverity = result.severity
    }
  }

  return maxSeverity
}

// =============================================================================
// Core Detection Functions
// =============================================================================

/**
 * 检测胜率衰退
 */
async function detectWinRateDecay(
  strategyId: string,
  thresholds: SensitivityThresholds
): Promise<DecayDetectionResult> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: { winRate: true },
  })

  // 获取历史平均胜率 (30天)
  const history = await prisma.healthScoreHistory.findMany({
    where: {
      strategyId,
      recordedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
    },
    select: { profitability: true },
    orderBy: { recordedAt: 'desc' },
  })

  const currentWinRate = toNumber(strategy?.winRate)
  const historicalAvg = history.length > 0
    ? history.reduce((sum, h) => sum + h.profitability, 0) / history.length
    : currentWinRate

  const changePercent = historicalAvg > 0
    ? ((currentWinRate - historicalAvg) / historicalAvg) * 100
    : 0

  const detected = changePercent <= -(thresholds.winRateDecline * 100)

  return {
    type: 'win_rate',
    detected,
    severity: detected ? getSeverityFromChange(changePercent) : 'low',
    currentValue: currentWinRate,
    historicalValue: historicalAvg,
    changePercent,
    detectedAt: new Date(),
    message: detected
      ? `胜率下降 ${Math.abs(changePercent).toFixed(1)}%，从 ${historicalAvg.toFixed(1)}% 降至 ${currentWinRate.toFixed(1)}%`
      : '胜率正常',
  }
}

/**
 * 检测收益率衰退
 */
async function detectReturnDecay(
  strategyId: string,
  thresholds: SensitivityThresholds
): Promise<DecayDetectionResult> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: { profitRate: true },
  })

  // 获取回测预期收益
  const backtest = await prisma.backtestResult.findFirst({
    where: { strategyId },
    select: { totalReturn: true },
    orderBy: { createdAt: 'desc' },
  })

  const currentReturn = toNumber(strategy?.profitRate)
  const expectedReturn = toNumber(backtest?.totalReturn) || currentReturn

  const shortfall = expectedReturn > 0
    ? (expectedReturn - currentReturn) / expectedReturn
    : 0

  const detected = shortfall >= thresholds.returnShortfall
  const changePercent = expectedReturn > 0
    ? ((currentReturn - expectedReturn) / expectedReturn) * 100
    : 0

  return {
    type: 'return',
    detected,
    severity: detected ? getSeverityFromChange(changePercent) : 'low',
    currentValue: currentReturn,
    historicalValue: expectedReturn,
    changePercent,
    detectedAt: new Date(),
    message: detected
      ? `收益率不及预期 ${(shortfall * 100).toFixed(1)}%，当前 ${currentReturn.toFixed(2)}%，预期 ${expectedReturn.toFixed(2)}%`
      : '收益率正常',
  }
}

/**
 * 检测夏普比率衰退
 */
async function detectSharpeDecay(
  strategyId: string,
  thresholds: SensitivityThresholds
): Promise<DecayDetectionResult> {
  // 获取最近的回测结果
  const backtests = await prisma.backtestResult.findMany({
    where: { strategyId },
    select: { sharpeRatio: true, createdAt: true },
    orderBy: { createdAt: 'desc' },
    take: thresholds.sharpeNegativeDays + 3,
  })

  if (backtests.length === 0) {
    return {
      type: 'sharpe',
      detected: false,
      severity: 'low',
      currentValue: 0,
      historicalValue: 0,
      changePercent: 0,
      detectedAt: new Date(),
      message: '无回测数据',
    }
  }

  const currentSharpe = toNumber(backtests[0]?.sharpeRatio)
  const recentNegativeDays = backtests.filter(b => toNumber(b.sharpeRatio) < 0).length

  const historicalSharpe = backtests.length > 1
    ? backtests.slice(1).reduce((sum, b) => sum + toNumber(b.sharpeRatio), 0) / (backtests.length - 1)
    : currentSharpe

  const detected = currentSharpe < 0 && recentNegativeDays >= thresholds.sharpeNegativeDays
  const changePercent = historicalSharpe !== 0
    ? ((currentSharpe - historicalSharpe) / Math.abs(historicalSharpe)) * 100
    : 0

  return {
    type: 'sharpe',
    detected,
    severity: detected ? getSeverityFromChange(changePercent) : 'low',
    currentValue: currentSharpe,
    historicalValue: historicalSharpe,
    changePercent,
    detectedAt: new Date(),
    message: detected
      ? `夏普比率已连续 ${recentNegativeDays} 天为负，当前 ${currentSharpe.toFixed(2)}`
      : '夏普比率正常',
  }
}

/**
 * 检测最大回撤突破
 */
async function detectDrawdownDecay(
  strategyId: string,
  thresholds: SensitivityThresholds
): Promise<DecayDetectionResult> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: { maxDrawdown: true },
  })

  // 获取历史最大回撤
  const backtest = await prisma.backtestResult.findFirst({
    where: { strategyId },
    select: { maxDrawdown: true },
    orderBy: { createdAt: 'desc' },
  })

  const currentDrawdown = toNumber(strategy?.maxDrawdown)
  const historicalMaxDrawdown = toNumber(backtest?.maxDrawdown) || currentDrawdown

  const exceedRatio = historicalMaxDrawdown > 0
    ? currentDrawdown / historicalMaxDrawdown
    : 1

  const detected = exceedRatio >= thresholds.drawdownExceed
  const changePercent = ((currentDrawdown - historicalMaxDrawdown) / Math.max(historicalMaxDrawdown, 1)) * 100

  return {
    type: 'drawdown',
    detected,
    severity: detected ? getSeverityFromChange(changePercent) : 'low',
    currentValue: currentDrawdown,
    historicalValue: historicalMaxDrawdown,
    changePercent,
    detectedAt: new Date(),
    message: detected
      ? `最大回撤 ${currentDrawdown.toFixed(2)}% 超过历史最大 ${historicalMaxDrawdown.toFixed(2)}%`
      : '回撤在可控范围内',
  }
}

/**
 * 检测信号频率异常
 */
async function detectSignalFrequencyDecay(
  strategyId: string,
  thresholds: SensitivityThresholds
): Promise<DecayDetectionResult> {
  const now = new Date()
  const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

  // 最近 7 天执行次数
  const recent = await prisma.strategyExecution.count({
    where: {
      strategyId,
      createdAt: { gte: last7Days },
    },
  })

  // 过去 30 天执行次数
  const historical = await prisma.strategyExecution.count({
    where: {
      strategyId,
      createdAt: { gte: last30Days, lt: last7Days },
    },
  })

  const recentDailyAvg = recent / 7
  const historicalDailyAvg = historical / 23 // 30 - 7 = 23 天

  // 计算偏离程度
  const deviation = historicalDailyAvg > 0
    ? Math.abs(recentDailyAvg - historicalDailyAvg) / historicalDailyAvg
    : 0

  const detected = deviation >= thresholds.signalFreqDeviation
  const changePercent = historicalDailyAvg > 0
    ? ((recentDailyAvg - historicalDailyAvg) / historicalDailyAvg) * 100
    : 0

  return {
    type: 'signal_freq',
    detected,
    severity: detected ? getSeverityFromChange(changePercent) : 'low',
    currentValue: recentDailyAvg,
    historicalValue: historicalDailyAvg,
    changePercent,
    detectedAt: new Date(),
    message: detected
      ? `信号频率异常：当前日均 ${recentDailyAvg.toFixed(1)} 次，历史日均 ${historicalDailyAvg.toFixed(1)} 次`
      : '信号频率正常',
  }
}

// =============================================================================
// Main Service Functions
// =============================================================================

/**
 * 执行全面性能衰退检测
 */
export async function detectPerformanceDecay(
  strategyId: string,
  sensitivity: SensitivityLevel = 'medium'
): Promise<{
  hasDecay: boolean
  overallSeverity: DecaySeverity
  results: DecayDetectionResult[]
}> {
  const thresholds = SENSITIVITY_CONFIGS[sensitivity]

  const results = await Promise.all([
    detectWinRateDecay(strategyId, thresholds),
    detectReturnDecay(strategyId, thresholds),
    detectSharpeDecay(strategyId, thresholds),
    detectDrawdownDecay(strategyId, thresholds),
    detectSignalFrequencyDecay(strategyId, thresholds),
  ])

  const detectedResults = results.filter(r => r.detected)
  const hasDecay = detectedResults.length > 0
  const overallSeverity = hasDecay ? getOverallSeverity(detectedResults) : 'low'

  return {
    hasDecay,
    overallSeverity,
    results,
  }
}

/**
 * 生成诊断报告
 */
export async function generateDiagnosticReport(
  strategyId: string,
  decayResults: DecayDetectionResult[]
): Promise<DiagnosticReport> {
  const strategy = await prisma.strategy.findUnique({
    where: { id: strategyId },
    select: {
      name: true,
      symbol: true,
      type: true,
      config: true,
    },
  })

  const detectedIssues = decayResults.filter(r => r.detected)

  // 性能变化摘要
  const performanceChanges = detectedIssues.map(issue => ({
    metric: getMetricLabel(issue.type),
    current: formatValue(issue.currentValue, issue.type),
    historical: formatValue(issue.historicalValue, issue.type),
    change: `${issue.changePercent >= 0 ? '+' : ''}${issue.changePercent.toFixed(1)}%`,
  }))

  // 可能原因分析
  const possibleCauses = analyzeCauses(detectedIssues)

  // 优化建议
  const recommendations = generateRecommendations(detectedIssues)

  return {
    summary: detectedIssues.length > 0
      ? `策略 "${strategy?.name}" 检测到 ${detectedIssues.length} 项性能衰退指标`
      : `策略 "${strategy?.name}" 运行状态良好`,
    performanceChanges,
    possibleCauses,
    recommendations,
    generatedAt: new Date(),
  }
}

function getMetricLabel(type: DecayType): string {
  const labels: Record<DecayType, string> = {
    win_rate: '胜率',
    return: '收益率',
    sharpe: '夏普比率',
    drawdown: '最大回撤',
    signal_freq: '信号频率',
  }
  return labels[type]
}

function formatValue(value: number, type: DecayType): string {
  switch (type) {
    case 'win_rate':
    case 'return':
    case 'drawdown':
      return `${value.toFixed(2)}%`
    case 'sharpe':
      return value.toFixed(2)
    case 'signal_freq':
      return `${value.toFixed(1)} 次/天`
    default:
      return value.toString()
  }
}

function analyzeCauses(issues: DecayDetectionResult[]): string[] {
  const causes: string[] = []

  for (const issue of issues) {
    switch (issue.type) {
      case 'win_rate':
        causes.push('市场趋势可能发生变化')
        causes.push('入场信号条件可能需要优化')
        break
      case 'return':
        causes.push('策略预期收益与实际市场环境不匹配')
        causes.push('仓位管理可能需要调整')
        break
      case 'sharpe':
        causes.push('风险调整后收益下降')
        causes.push('市场波动率可能增加')
        break
      case 'drawdown':
        causes.push('止损设置可能不够严格')
        causes.push('仓位规模可能过大')
        break
      case 'signal_freq':
        causes.push('市场活跃度变化')
        causes.push('策略参数可能需要调整')
        break
    }
  }

  return [...new Set(causes)]
}

function generateRecommendations(issues: DecayDetectionResult[]): DiagnosticReport['recommendations'] {
  const recommendations: DiagnosticReport['recommendations'] = []

  for (const issue of issues) {
    switch (issue.type) {
      case 'win_rate':
        recommendations.push({
          action: '检查并优化入场信号条件',
          priority: issue.severity === 'critical' ? 'high' : 'medium',
          expectedImprovement: '预计可提升胜率 5-10%',
        })
        break
      case 'return':
        recommendations.push({
          action: '调整仓位管理策略',
          priority: issue.severity === 'critical' ? 'high' : 'medium',
          expectedImprovement: '预计可改善收益率',
        })
        break
      case 'sharpe':
        recommendations.push({
          action: '降低交易频率或优化止损',
          priority: 'medium',
          expectedImprovement: '预计可提升风险调整收益',
        })
        break
      case 'drawdown':
        recommendations.push({
          action: '收紧止损设置至 5%',
          priority: 'high',
          expectedImprovement: '预计可降低最大回撤 20-30%',
        })
        recommendations.push({
          action: '降低单笔仓位规模',
          priority: 'medium',
          expectedImprovement: '预计可降低整体风险',
        })
        break
      case 'signal_freq':
        recommendations.push({
          action: '审查交易条件是否过于严格或宽松',
          priority: 'low',
          expectedImprovement: '恢复正常交易频率',
        })
        break
    }
  }

  // 按优先级排序
  const priorityOrder = { high: 0, medium: 1, low: 2 }
  return recommendations.sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority])
}

/**
 * 创建性能预警
 */
export async function createPerformanceAlert(
  strategyId: string,
  userId: string,
  decayResult: DecayDetectionResult,
  diagnosis: DiagnosticReport
): Promise<PerformanceAlert> {
  const alert = await prisma.performanceAlert.create({
    data: {
      strategyId,
      userId,
      alertType: decayResult.type,
      severity: decayResult.severity,
      status: 'pending',
      metrics: decayResult as unknown as Prisma.InputJsonValue,
      diagnosis: diagnosis as unknown as Prisma.InputJsonValue,
    },
  })

  return {
    id: alert.id,
    strategyId: alert.strategyId,
    userId: alert.userId,
    alertType: alert.alertType as DecayType,
    severity: alert.severity as DecaySeverity,
    status: alert.status as AlertStatus,
    metrics: decayResult,
    diagnosis,
    createdAt: alert.createdAt,
  }
}

/**
 * 获取策略预警列表
 */
export async function getPerformanceAlerts(
  strategyId: string,
  options?: {
    status?: AlertStatus
    severity?: DecaySeverity
    limit?: number
    offset?: number
  }
): Promise<PerformanceAlert[]> {
  const where: Prisma.PerformanceAlertWhereInput = { strategyId }

  if (options?.status) {
    where.status = options.status
  }
  if (options?.severity) {
    where.severity = options.severity
  }

  const alerts = await prisma.performanceAlert.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: options?.limit || 50,
    skip: options?.offset || 0,
  })

  return alerts.map(alert => ({
    id: alert.id,
    strategyId: alert.strategyId,
    userId: alert.userId,
    alertType: alert.alertType as DecayType,
    severity: alert.severity as DecaySeverity,
    status: alert.status as AlertStatus,
    metrics: alert.metrics as unknown as DecayDetectionResult,
    diagnosis: alert.diagnosis as unknown as DiagnosticReport,
    createdAt: alert.createdAt,
    acknowledgedAt: alert.acknowledgedAt || undefined,
    resolvedAt: alert.resolvedAt || undefined,
  }))
}

/**
 * 确认预警
 */
export async function acknowledgeAlert(alertId: string): Promise<void> {
  await prisma.performanceAlert.update({
    where: { id: alertId },
    data: {
      status: 'acknowledged',
      acknowledgedAt: new Date(),
    },
  })
}

/**
 * 解决预警
 */
export async function resolveAlert(alertId: string): Promise<void> {
  await prisma.performanceAlert.update({
    where: { id: alertId },
    data: {
      status: 'resolved',
      resolvedAt: new Date(),
    },
  })
}

/**
 * 获取灵敏度配置
 */
export async function getSensitivityConfig(
  userId: string,
  strategyId?: string
): Promise<{ sensitivity: SensitivityLevel; channels: Record<string, boolean> }> {
  const config = await prisma.alertSensitivityConfig.findFirst({
    where: strategyId
      ? { userId, strategyId }
      : { userId, strategyId: null },
  })

  return {
    sensitivity: (config?.sensitivity as SensitivityLevel) || 'medium',
    channels: (config?.channels as Record<string, boolean>) || {
      app: true,
      email: false,
      telegram: false,
    },
  }
}

/**
 * 更新灵敏度配置
 */
export async function updateSensitivityConfig(
  userId: string,
  config: {
    strategyId?: string
    sensitivity: SensitivityLevel
    channels: Record<string, boolean>
  }
): Promise<void> {
  await prisma.alertSensitivityConfig.upsert({
    where: {
      userId_strategyId: {
        userId,
        strategyId: config.strategyId || '',
      },
    },
    create: {
      userId,
      strategyId: config.strategyId,
      sensitivity: config.sensitivity,
      channels: config.channels as Prisma.InputJsonValue,
    },
    update: {
      sensitivity: config.sensitivity,
      channels: config.channels as Prisma.InputJsonValue,
    },
  })
}

/**
 * 批量检测所有活跃策略 (定时任务使用)
 */
export async function batchDetectPerformanceDecay(): Promise<{
  checked: number
  alertsCreated: number
}> {
  const activeStrategies = await prisma.strategy.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true, userId: true },
  })

  let alertsCreated = 0

  for (const strategy of activeStrategies) {
    try {
      // 获取灵敏度配置
      const { sensitivity } = await getSensitivityConfig(strategy.userId, strategy.id)

      // 执行检测
      const { hasDecay, results } = await detectPerformanceDecay(strategy.id, sensitivity)

      if (hasDecay) {
        // 检查是否已有未处理的同类型预警 (24小时内)
        const existingAlerts = await prisma.performanceAlert.findMany({
          where: {
            strategyId: strategy.id,
            status: 'pending',
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
        })

        const existingTypes = new Set(existingAlerts.map(a => a.alertType))
        const newIssues = results.filter(r => r.detected && !existingTypes.has(r.type))

        if (newIssues.length > 0) {
          const diagnosis = await generateDiagnosticReport(strategy.id, results)

          for (const issue of newIssues) {
            await createPerformanceAlert(strategy.id, strategy.userId, issue, diagnosis)
            alertsCreated++
          }
        }
      }
    } catch (error) {
      console.error(`Failed to detect decay for strategy ${strategy.id}:`, error)
    }
  }

  return {
    checked: activeStrategies.length,
    alertsCreated,
  }
}
