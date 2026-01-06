# EPIC-P0-001: Trading Environment Modes

## 概述

- **目标**: 实现 4 层交易环境模式，确保用户从安全环境逐步过渡到实盘
- **范围**: sandbox → paper → live-guard → live-full 四种模式
- **不包含**: Docker/gVisor 沙盒隔离 (推迟到 P2)

## 关联功能

| FID     | 功能名                       | 在本 Epic 中的角色 |
| ------- | ---------------------------- | ------------------ |
| F-M5-17 | Trading Environment (4 模式) | 核心               |
| F-M5-23 | 环境模式 UI 顶部栏           | 支撑               |
| F-M4-02 | 模拟/实盘切换                | 依赖               |

## 环境模式定义

| 模式     | 英文         | 说明                     | 风险等级 |
| -------- | ------------ | ------------------------ | -------- |
| 沙盒     | `sandbox`    | 纯模拟，无交易所连接     | 无风险   |
| 模拟盘   | `paper`      | 连接交易所行情，虚拟交易 | 低风险   |
| 实盘护栏 | `live-guard` | 实盘交易，需审批每笔订单 | 中风险   |
| 完全实盘 | `live-full`  | 实盘交易，自主执行       | 高风险   |

## Stories 分解

| Story ID  | 标题                       | 估算 | 依赖      | 状态 |
| --------- | -------------------------- | ---- | --------- | ---- |
| STORY-001 | 环境模式类型定义           | 0.5d | -         | Todo |
| STORY-002 | 环境模式状态管理 (Zustand) | 1d   | STORY-001 | Todo |
| STORY-003 | 环境模式切换 API           | 1d   | STORY-001 | Todo |
| STORY-004 | 环境模式 UI 顶部栏         | 1d   | STORY-002 | Todo |
| STORY-005 | 环境切换确认弹窗           | 0.5d | STORY-004 | Todo |
| STORY-006 | 环境模式权限校验           | 1d   | STORY-003 | Todo |

## 验收标准 (Epic 级别)

- [ ] 用户可以在 4 种环境模式之间切换
- [ ] 顶部栏显示当前环境模式状态 (颜色编码)
- [ ] sandbox 模式下无法连接真实交易所
- [ ] live-guard 模式下每笔订单需要审批
- [ ] live-full 模式需要额外确认步骤
- [ ] 环境模式持久化存储

## 技术方案要点

### 类型定义

```typescript
type TradingEnvironment = 'sandbox' | 'paper' | 'live-guard' | 'live-full'

interface EnvironmentConfig {
  mode: TradingEnvironment
  riskLevel: 'none' | 'low' | 'medium' | 'high'
  requiresApproval: boolean
  canConnectExchange: boolean
  canExecuteRealTrades: boolean
}
```

### 状态管理

```typescript
interface EnvironmentStore {
  currentMode: TradingEnvironment
  setMode: (mode: TradingEnvironment) => void
  canSwitchTo: (mode: TradingEnvironment) => boolean
}
```

### UI 颜色编码

- `sandbox`: 灰色 (neutral)
- `paper`: 蓝色 (info)
- `live-guard`: 橙色 (warning)
- `live-full`: 红色 (danger)

## 风险与依赖

| 风险/依赖                     | 影响 | 缓解措施   |
| ----------------------------- | ---- | ---------- |
| 与现有 paper trading 逻辑冲突 | 中   | 渐进式重构 |
| 环境切换状态不一致            | 高   | 统一状态源 |

## 里程碑

- **开始日期**: Week 1 Day 1
- **目标完成**: Week 1 Day 5
- **关键检查点**: Week 1 Day 3 (核心逻辑完成)

---

**估算工作量**: 5 人天 **优先级**: P0 最高
