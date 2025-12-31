# Shared Modules

> [← 返回根目录](../CLAUDE.md)

## 模块概述

`shared/` 目录包含 Delta Terminal 所有服务共享的代码库，确保类型一致性和代码复用。

---

## 子模块

| 模块             | 路径                  | 描述                     | 状态      |
| ---------------- | --------------------- | ------------------------ | --------- |
| **common-types** | `shared/common-types` | 通用 TypeScript 类型定义 | ✅ 已完成 |
| **utils**        | `shared/utils`        | 工具函数库               | ✅ 已完成 |
| **config**       | `shared/config`       | 配置管理与服务发现       | ✅ 已完成 |

---

## common-types

### 模块信息

| 属性       | 值                    |
| ---------- | --------------------- |
| **包名**   | `@delta/common-types` |
| **入口**   | `src/index.ts`        |
| **技术栈** | TypeScript, Zod       |

### 导出的类型

```typescript
// 用户相关
export * from './user.types'

// 策略相关
export * from './strategy.types'

// 订单相关
export * from './order.types'

// 市场数据
export * from './market.types'

// 通用类型
export * from './common.types'

// API 响应
export * from './api'

// A2UI 系统
export * from './insight.types'

// SPIRIT 引擎
export * from './spirit'

// 永续合约
export * from './perpetual'
```

### 关键类型

```typescript
// 环境枚举
enum Environment {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production',
}

// API 响应
interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  code?: string
}

// 分页
interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  pageSize: number
  hasMore: boolean
}
```

---

## utils

### 模块信息

| 属性       | 值             |
| ---------- | -------------- |
| **包名**   | `@delta/utils` |
| **入口**   | `src/index.ts` |
| **技术栈** | TypeScript     |

### 导出的工具

```typescript
// 日志
export * from './logger'

// 数据验证
export * from './validation'

// 格式化
export * from './formatting'

// 日期处理
export * from './date'

// 错误处理
export * from './errors'
```

### 关键工具函数

```typescript
// logger.ts
function createLogger(service: string): Logger;

// validation.ts
function validateSchema<T>(schema: ZodSchema<T>, data: unknown): T;

// formatting.ts
function formatCurrency(value: number, currency?: string): string;
function formatPercent(value: number, decimals?: number): string;

// date.ts
function formatTimestamp(ts: number, format?: string): string;
function parseTimeframe(tf: string): number; // '1h' -> 3600000

// errors.ts
class AppError extends Error { ... }
class ValidationError extends AppError { ... }
class NotFoundError extends AppError { ... }
```

---

## config

### 模块信息

| 属性       | 值                      |
| ---------- | ----------------------- |
| **包名**   | `@delta/config`         |
| **入口**   | `src/index.ts`          |
| **技术栈** | TypeScript, Zod, dotenv |

### 服务端口规范

```typescript
export const SERVICE_PORTS = {
  // Frontend
  WEB_APP: 3000,
  API_GATEWAY: 3001,

  // Backend Services (Node.js) - 4000-4999
  AUTH_SERVICE: 4001,
  USER_SERVICE: 4002,
  STRATEGY_SERVICE: 4003,
  AI_ORCHESTRATOR: 4010,

  // AI Engine (Python) - 8000-8099
  NLP_PROCESSOR: 8001,
  STRATEGY_GENERATOR: 8002,
  SIGNAL_ANALYZER: 8003,

  // Trading Engine (Python) - 8100-8199
  ORDER_EXECUTOR: 8101,
  RISK_MANAGER: 8102,
  EXCHANGE_CONNECTOR: 8103,

  // Data Pipeline (Python) - 8200-8299
  MARKET_DATA_COLLECTOR: 8201,
  BACKTEST_ENGINE: 8202,
  ANALYTICS_SERVICE: 8203,
}
```

### 导出的配置

```typescript
// 环境配置
export const config: EnvConfig

// 数据库配置
export const databaseConfig: DatabaseConfig

// Redis 配置
export const redisConfig: RedisConfig

// JWT 配置
export const jwtConfig: JwtConfig

// 应用配置
export const appConfig: AppConfig

// 日志配置
export const logConfig: LogConfig

// 服务 URL
export const serviceUrls: ServiceUrls

// CORS 配置
export const corsConfig: CorsConfig

// 辅助函数
export function getServiceUrl(serviceName: keyof typeof serviceUrls): string
export function isProductionUrl(url: string): boolean

// 事件系统
export * from './events'
```

---

## 使用方式

### 安装

```bash
# 在服务的 package.json 中添加依赖
{
  "dependencies": {
    "@delta/common-types": "workspace:*",
    "@delta/utils": "workspace:*",
    "@delta/config": "workspace:*"
  }
}
```

### 使用示例

```typescript
// 导入类型
import { User, Strategy, ApiResponse } from '@delta/common-types'

// 导入工具
import { createLogger, formatCurrency } from '@delta/utils'

// 导入配置
import { serviceUrls, getServiceUrl } from '@delta/config'

// 使用
const logger = createLogger('my-service')
const authUrl = getServiceUrl('authService')
const formatted = formatCurrency(1234.56) // "$1,234.56"
```

---

## 构建

```bash
# 构建所有 shared 模块
pnpm build --filter="./shared/*"

# 构建特定模块
pnpm build --filter=@delta/common-types
```

---

## 测试

```bash
# 测试所有 shared 模块
pnpm test --filter="./shared/*"
```

---

**最后更新**: 2025-12-31
