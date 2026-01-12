/**
 * 统一导航配置
 * 所有导航组件（Sidebar、MobileBottomNav、Header）都引用此配置
 */

import {
  BarChart3,
  Bot,
  History,
  LayoutGrid,
  MessageSquare,
  Plus,
  Settings,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  id: string
  label: string
  href: string
  icon: LucideIcon
  /** 是否在移动端底部导航显示 */
  showInMobile?: boolean
  /** 是否在桌面端侧边栏显示 */
  showInSidebar?: boolean
  /** 移动端是否为中心突出按钮 */
  isMobileCenter?: boolean
  /** 分组：main | bottom */
  group: 'main' | 'bottom'
}

/**
 * 主导航项
 */
export const navigationItems: NavItem[] = [
  {
    id: 'chat',
    label: '对话',
    href: '/chat',
    icon: MessageSquare,
    showInMobile: true,
    showInSidebar: false, // Sidebar 有独立的对话模式选择器
    isMobileCenter: true,
    group: 'main',
  },
  {
    id: 'strategies',
    label: '策略',
    href: '/strategies',
    icon: Bot,
    showInMobile: true,
    showInSidebar: true,
    group: 'main',
  },
  {
    id: 'backtest',
    label: '回测',
    href: '/backtest',
    icon: BarChart3,
    showInMobile: true,
    showInSidebar: true,
    group: 'main',
  },
  {
    id: 'paper-trading',
    label: '模拟交易',
    href: '/paper-trading',
    icon: Wallet,
    showInMobile: false,
    showInSidebar: true,
    group: 'main',
  },
  {
    id: 'history',
    label: '历史',
    href: '/history',
    icon: History,
    showInMobile: false,
    showInSidebar: true,
    group: 'main',
  },
]

/**
 * 底部/次要导航项
 */
export const bottomNavItems: NavItem[] = [
  {
    id: 'settings',
    label: '设置',
    href: '/settings',
    icon: Settings,
    showInMobile: true,
    showInSidebar: true,
    group: 'bottom',
  },
]

/**
 * 获取移动端底部导航项
 */
export function getMobileNavItems(): NavItem[] {
  const allItems = [...navigationItems, ...bottomNavItems]
  return allItems.filter(item => item.showInMobile)
}

/**
 * 获取桌面端侧边栏导航项
 */
export function getSidebarNavItems(): { main: NavItem[]; bottom: NavItem[] } {
  return {
    main: navigationItems.filter(item => item.showInSidebar),
    bottom: bottomNavItems.filter(item => item.showInSidebar),
  }
}

/**
 * 布局常量 - CSS 变量对应值
 */
export const LAYOUT = {
  /** Header 高度（含行情条） */
  HEADER_HEIGHT: 94,
  /** Header 基础高度（不含行情条） */
  HEADER_BASE_HEIGHT: 64,
  /** 行情条高度 */
  TICKER_HEIGHT: 30,
  /** Sidebar 宽度 */
  SIDEBAR_WIDTH: 260,
  /** Canvas 面板宽度 */
  CANVAS_WIDTH: 480,
  /** 移动端底部导航高度 */
  MOBILE_NAV_HEIGHT: 80,
} as const
