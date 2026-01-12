'use client'

import React from 'react'

import { LAYOUT } from '@/config/navigation'
import { cn } from '@/lib/utils'

import { AgentList } from './AgentList'
import { ChatHistoryPanel } from './ChatHistoryPanel'
import { ModeSelector } from './ModeSelector'
import { PnLPanel } from './PnLPanel'
import { RiskPanel } from './RiskPanel'

/**
 * 功能化 Sidebar 组件
 * 基于 PRD S77 完整布局 (ChatGPT Style)
 *
 * 结构:
 * ┌──────────────┐
 * │ 模式选择器   │  ← ① 高度 48px
 * ├──────────────┤
 * │ 盈亏仪表盘   │  ← ② 高度 80px
 * ├──────────────┤
 * │              │
 * │ Agent 列表   │  ← ③ 自适应高度
 * │              │
 * ├──────────────┤
 * │ 风险概览     │  ← ④ 高度 60px，可折叠
 * ├──────────────┤
 * │ 历史对话     │  ← ⑤ 最大 120px
 * └──────────────┘
 */

interface FunctionalSidebarProps {
  className?: string
}

export function FunctionalSidebar({ className }: FunctionalSidebarProps) {
  return (
    <aside
      className={cn(
        // 使用 LAYOUT 常量定义定位
        'fixed left-0 flex flex-col z-30',
        'glass border-l-0 border-y-0 rounded-none',
        className
      )}
      style={{
        top: LAYOUT.HEADER_HEIGHT,
        height: `calc(100vh - ${LAYOUT.HEADER_HEIGHT}px)`,
        width: LAYOUT.SIDEBAR_WIDTH,
      }}
    >
      {/* ① 模式选择器 */}
      <ModeSelector />

      {/* ② 盈亏仪表盘 */}
      <PnLPanel />

      {/* ③ Agent 列表 (flex-1 占据剩余空间) */}
      <AgentList />

      {/* ④ 风险概览 */}
      <RiskPanel />

      {/* ⑤ 历史对话 */}
      <ChatHistoryPanel />
    </aside>
  )
}

export { AgentList } from './AgentList'
export { ChatHistoryPanel } from './ChatHistoryPanel'
export { ModeSelector } from './ModeSelector'
export { PnLPanel } from './PnLPanel'
export { RiskPanel } from './RiskPanel'
