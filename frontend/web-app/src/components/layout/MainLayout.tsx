'use client'

import React from 'react'

import { LAYOUT } from '@/config/navigation'
import { FunctionalSidebar } from '@/components/sidebar'

import { Header } from './Header'
import { MobileBottomNav } from './MobileBottomNav'

/**
 * MainLayout - 通用布局组件
 * 用于非 Chat 页面 (如 backtest, trading 等)
 *
 * 对于主要的 AI 对话页面，请使用 A2UILayout
 * 布局常量统一使用 @/config/navigation 中的 LAYOUT
 */

interface MainLayoutProps {
  children: React.ReactNode
  /** 是否显示 Sidebar (默认 true) */
  showSidebar?: boolean
}

export function MainLayout({ children, showSidebar = true }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-background overflow-x-hidden">
      <Header />
      <div className="flex">
        {/* Sidebar - 桌面端显示 */}
        {showSidebar && (
          <div className="hidden md:block">
            <FunctionalSidebar />
          </div>
        )}

        {/* Main Content - 移动端无左边距，桌面端有 Sidebar 宽度边距 */}
        <main
          className={`flex-1 p-6 pb-20 md:pb-6 ${showSidebar ? 'md:ml-[260px]' : ''}`}
          style={{
            minHeight: `calc(100vh - ${LAYOUT.HEADER_HEIGHT}px)`,
          }}
        >
          <div className="container mx-auto">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav />
    </div>
  )
}
