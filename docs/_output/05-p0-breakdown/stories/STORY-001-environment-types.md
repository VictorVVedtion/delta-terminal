# STORY-001: 环境模式类型定义

## 基本信息

- **所属 Epic**: EPIC-P0-001 Trading Environment
- **关联功能**: F-M5-17
- **估算**: 0.5d
- **优先级**: P0

## 用户故事

**As a** 开发者 **I want** 明确的环境模式类型定义 **So that** 整个系统对环境模式有统一的理解

## 验收标准

- [ ] Given 类型文件存在, When 导入类型, Then 可以使用 TradingEnvironment 类型
- [ ] Given 环境配置类型, When 创建配置, Then 每个模式有对应的权限配置
- [ ] Given Zod schema, When 验证输入, Then 可以验证环境模式合法性

## 技术备注

### 涉及文件

- `shared/common-types/src/trading-environment.ts` (新建)
- `frontend/web-app/src/types/environment.ts` (新建)

### 类型定义

```typescript
// shared/common-types/src/trading-environment.ts
export type TradingEnvironment = 'sandbox' | 'paper' | 'live-guard' | 'live-full'

export interface EnvironmentConfig {
  mode: TradingEnvironment
  displayName: string
  description: string
  riskLevel: 'none' | 'low' | 'medium' | 'high'
  color: string
  icon: string
  permissions: EnvironmentPermissions
}

export interface EnvironmentPermissions {
  canConnectExchange: boolean
  canExecuteRealTrades: boolean
  requiresApproval: boolean
  canAccessRealBalance: boolean
}

export const ENVIRONMENT_CONFIGS: Record<TradingEnvironment, EnvironmentConfig> = {
  sandbox: {
    mode: 'sandbox',
    displayName: 'Sandbox',
    description: 'Pure simulation, no exchange connection',
    riskLevel: 'none',
    color: '#6B7280', // gray
    icon: 'flask',
    permissions: {
      canConnectExchange: false,
      canExecuteRealTrades: false,
      requiresApproval: false,
      canAccessRealBalance: false,
    },
  },
  paper: {
    mode: 'paper',
    displayName: 'Paper Trading',
    description: 'Real market data, virtual trades',
    riskLevel: 'low',
    color: '#3B82F6', // blue
    icon: 'document',
    permissions: {
      canConnectExchange: true,
      canExecuteRealTrades: false,
      requiresApproval: false,
      canAccessRealBalance: true,
    },
  },
  'live-guard': {
    mode: 'live-guard',
    displayName: 'Live (Guarded)',
    description: 'Real trades with approval required',
    riskLevel: 'medium',
    color: '#F59E0B', // orange
    icon: 'shield',
    permissions: {
      canConnectExchange: true,
      canExecuteRealTrades: true,
      requiresApproval: true,
      canAccessRealBalance: true,
    },
  },
  'live-full': {
    mode: 'live-full',
    displayName: 'Live (Full)',
    description: 'Autonomous trading',
    riskLevel: 'high',
    color: '#EF4444', // red
    icon: 'lightning',
    permissions: {
      canConnectExchange: true,
      canExecuteRealTrades: true,
      requiresApproval: false,
      canAccessRealBalance: true,
    },
  },
}
```

### Zod Schema

```typescript
import { z } from 'zod'

export const tradingEnvironmentSchema = z.enum(['sandbox', 'paper', 'live-guard', 'live-full'])
```

## 设计参考

- 参考 `types/safety.ts` 中的风险等级定义
- 颜色编码参考 `UI设计规范.md`

---

**创建日期**: 2026-01-05 **负责人**: TBD
