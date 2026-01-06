# EPIC-P0-003: Kill Switch Complete

## 概述

- **目标**: 完成 Kill Switch 完整功能，包括 UI 和 API 集成
- **范围**: 紧急停止 UI + API 调用 + 订单取消 + Agent 停止
- **不包含**: 可选平仓功能 (推迟到 P1)

## 关联功能

| FID     | 功能名               | 在本 Epic 中的角色 |
| ------- | -------------------- | ------------------ |
| F-M5-11 | Kill Switch UI       | 已实现，需增强     |
| F-M5-12 | Kill Switch API 集成 | 核心               |
| RAW-070 | 调用 API 取消订单    | 核心               |
| RAW-071 | 集成 AgentStore 停止 | 核心               |
| RAW-072 | 集成 Exchange API    | 核心               |

## Kill Switch 功能定义

| 操作           | 说明                | 必须/可选 |
| -------------- | ------------------- | --------- |
| 停止所有 Agent | 暂停所有策略执行    | 必须      |
| 取消所有挂单   | 通过交易所 API 取消 | 必须      |
| 发送紧急通知   | 通知用户已触发      | 必须      |
| 平仓所有持仓   | 市价平仓            | 可选 (P1) |

## Stories 分解

| Story ID  | 标题                  | 估算 | 依赖           | 状态 |
| --------- | --------------------- | ---- | -------------- | ---- |
| STORY-014 | Kill Switch 类型增强  | 0.5d | -              | Todo |
| STORY-015 | AgentStore 停止所有   | 1d   | STORY-014      | Todo |
| STORY-016 | Exchange API 取消订单 | 1.5d | F-M4-09        | Todo |
| STORY-017 | Kill Switch 执行器    | 1d   | STORY-015, 016 | Todo |
| STORY-018 | Kill Switch UI 增强   | 0.5d | STORY-017      | Todo |
| STORY-019 | 执行结果反馈 UI       | 0.5d | STORY-018      | Todo |
| STORY-020 | Kill Switch 日志记录  | 0.5d | STORY-017      | Todo |

## 验收标准 (Epic 级别)

- [ ] 点击 Kill Switch 按钮后，所有策略立即停止
- [ ] 交易所所有挂单在 5 秒内取消
- [ ] 显示执行结果 (成功/失败/部分成功)
- [ ] Kill Switch 触发记录可查询
- [ ] 误触发保护 (二次确认)
- [ ] 即使网络不稳定也能触发本地停止

## 技术方案要点

### 类型定义

```typescript
interface KillSwitchConfig {
  enabled: boolean
  requireConfirmation: boolean
  includeClosePositions: boolean // P1: 可选平仓
  notificationChannels: string[]
}

interface KillSwitchResult {
  triggeredAt: Date
  stoppedAgents: number
  cancelledOrders: number
  closedPositions: number // P1
  errors: KillSwitchError[]
  status: 'success' | 'partial' | 'failed'
}

interface KillSwitchError {
  step: 'stop_agents' | 'cancel_orders' | 'close_positions'
  message: string
  recoverable: boolean
}
```

### 执行流程

```
Kill Switch 触发 →
  1. 停止所有 Agent (本地立即执行)
  2. 取消所有挂单 (并行 API 调用)
  3. 发送紧急通知
  4. 记录日志
  5. 显示结果
```

### 容错设计

- 步骤 1 (停止 Agent) 失败 → 继续执行步骤 2
- 步骤 2 (取消订单) 部分失败 → 记录失败订单，显示 partial
- 网络完全断开 → 本地停止 Agent，提示稍后重试取消订单

## 风险与依赖

| 风险/依赖        | 影响 | 缓解措施            |
| ---------------- | ---- | ------------------- |
| 依赖 Binance API | 高   | 先完成 EPIC-P0-004  |
| 网络不稳定       | 高   | 本地优先，降级处理  |
| 订单取消失败     | 中   | 重试机制 + 人工提示 |

## 里程碑

- **开始日期**: Week 2 Day 1
- **目标完成**: Week 2 Day 5
- **关键检查点**: Week 2 Day 3 (核心执行器完成)

---

**估算工作量**: 5.5 人天 **优先级**: P0 最高
