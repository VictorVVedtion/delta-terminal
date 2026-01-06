/**
 * Spirit 核心类型定义 (Frontend Copy)
 * TODO: Use @delta/common-types when workspace linking is stable
 */

// Spirit 的生命周期状态
export type SpiritState =
  | 'dormant' // 静默: 无后端活动 (深灰色)
  | 'monitoring' // 监控: WebSocket 接收数据 (青色，低强度脉冲)
  | 'analyzing' // 分析: AI 处理中 (青→紫渐变，活跃动画)
  | 'executing' // 执行: 订单进行中 (荧光绿，节奏脉冲)
  | 'alerting' // 警告: 风险告警 (金/橙色，不规则闪烁)
  | 'error' // 错误: 连接失败 (红色闪烁)

// 事件优先级
export type SpiritPriority =
  | 'p0' // Critical: 风险警告，立即通知
  | 'p1' // High: 信号发现，尽快通知
  | 'p2' // Normal: 订单成交，标准通知
  | 'p3' // Low: 性能里程碑，可延迟
  | 'p4' // Silent: 心跳，仅记录

// 事件类型枚举
export enum SpiritEventType {
  HEARTBEAT = 'heartbeat',
  MARKET_SCAN = 'market_scan',
  SIGNAL_DETECTED = 'signal_detected',
  STRATEGY_DECISION = 'strategy_decision',
  ORDER_SUBMITTED = 'order_submitted',
  ORDER_FILLED = 'order_filled',
  RISK_ALERT = 'risk_alert',
  SYSTEM_STATUS = 'system_status',
  ERROR = 'error',
}

// 可执行的操作 (Frontend Action)
export interface SpiritEventAction {
  label: string
  type: 'link' | 'callback'
  payload: string // URL or Callback ID
}

export interface SpiritEvent {
  id: string
  timestamp: number
  type: SpiritEventType
  priority: SpiritPriority
  title: string
  content: string
  spiritState: SpiritState
  metadata?: Record<string, unknown>
  actions?: SpiritEventAction[]
}

export type SpiritEmotion = 'calm' | 'curious' | 'excited' | 'concerned' | 'frustrated' | 'proud'

export interface SpiritEmotionState {
  current: SpiritEmotion
  intensity: number
  triggered_by: string
  timestamp: string
}

export type SpiritEmotionAnimation = 'pulse' | 'wave' | 'bounce' | 'shake' | 'glow' | 'none'

export interface SpiritEmotionVisual {
  emoji: string
  color_primary: string
  color_secondary: string
  animation: SpiritEmotionAnimation
  intensity: number
}

export const SPIRIT_EMOTION_VISUALS: Record<SpiritEmotion, SpiritEmotionVisual> = {
  calm: {
    emoji: '😊',
    color_primary: '#00ffff',
    color_secondary: '#0088ff',
    animation: 'pulse',
    intensity: 0.3,
  },
  curious: {
    emoji: '🤔',
    color_primary: '#a020f0',
    color_secondary: '#00ffff',
    animation: 'wave',
    intensity: 0.5,
  },
  excited: {
    emoji: '🎉',
    color_primary: '#00ff00',
    color_secondary: '#ccff00',
    animation: 'bounce',
    intensity: 0.8,
  },
  concerned: {
    emoji: '😰',
    color_primary: '#ffaa00',
    color_secondary: '#ff4400',
    animation: 'shake',
    intensity: 0.6,
  },
  frustrated: {
    emoji: '😤',
    color_primary: '#ff6600',
    color_secondary: '#ff0000',
    animation: 'shake',
    intensity: 0.9,
  },
  proud: {
    emoji: '🌟',
    color_primary: '#ffd700',
    color_secondary: '#ffaa00',
    animation: 'glow',
    intensity: 0.7,
  },
}
