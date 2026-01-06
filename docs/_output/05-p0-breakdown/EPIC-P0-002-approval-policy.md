# EPIC-P0-002: Trade Approval Policy

## 概述

- **目标**: 实现 4 种交易审批策略，让用户控制 AI 自主交易的程度
- **范围**: strict / smart / threshold / autonomous 四种策略
- **不包含**: 移动端审批 (推迟到 P1)

## 关联功能

| FID     | 功能名                | 在本 Epic 中的角色 |
| ------- | --------------------- | ------------------ |
| F-M5-19 | Trade Approval Policy | 核心               |
| F-M6-11 | 审批 WebSocket 推送   | 支撑               |
| F-M5-17 | Trading Environment   | 依赖               |

## 审批策略定义

| 策略 | 英文         | 说明                 | 适用场景  |
| ---- | ------------ | -------------------- | --------- |
| 严格 | `strict`     | 每笔交易都需人工审批 | 新手/测试 |
| 智能 | `smart`      | AI 判断是否需要审批  | 日常使用  |
| 阈值 | `threshold`  | 超过阈值才需审批     | 进阶用户  |
| 自主 | `autonomous` | 完全自主，仅通知     | 高级用户  |

## Stories 分解

| Story ID  | 标题                 | 估算 | 依赖      | 状态 |
| --------- | -------------------- | ---- | --------- | ---- |
| STORY-007 | 审批策略类型定义     | 0.5d | -         | Todo |
| STORY-008 | 审批策略配置 UI      | 1d   | STORY-007 | Todo |
| STORY-009 | 审批请求队列 (Store) | 1d   | STORY-007 | Todo |
| STORY-010 | 审批弹窗组件         | 1d   | STORY-009 | Todo |
| STORY-011 | 审批决策 API         | 1d   | STORY-009 | Todo |
| STORY-012 | 阈值配置 UI          | 0.5d | STORY-008 | Todo |
| STORY-013 | 审批超时自动拒绝     | 0.5d | STORY-011 | Todo |

## 验收标准 (Epic 级别)

- [ ] 用户可以选择 4 种审批策略之一
- [ ] `strict` 模式下，每笔订单都弹出审批弹窗
- [ ] `threshold` 模式下，可配置金额/比例阈值
- [ ] 审批超时 (30s) 自动拒绝
- [ ] 审批历史可查询
- [ ] 与 live-guard 环境模式联动

## 技术方案要点

### 类型定义

```typescript
type ApprovalPolicy = 'strict' | 'smart' | 'threshold' | 'autonomous'

interface ApprovalConfig {
  policy: ApprovalPolicy
  thresholdAmount?: number // threshold 模式阈值
  thresholdPercentage?: number // threshold 模式比例
  timeoutSeconds: number // 超时时间 (默认 30s)
  autoRejectOnTimeout: boolean // 超时自动拒绝
}

interface ApprovalRequest {
  id: string
  orderId: string
  action: 'buy' | 'sell'
  amount: number
  price: number
  reason: string
  createdAt: Date
  expiresAt: Date
  status: 'pending' | 'approved' | 'rejected' | 'expired'
}
```

### 审批流程

```
订单创建 → 检查策略 →
  ├─ autonomous → 直接执行
  ├─ threshold → 检查阈值 → 超过则等待审批
  ├─ smart → AI 判断 → 需要则等待审批
  └─ strict → 等待审批
```

## 风险与依赖

| 风险/依赖             | 影响 | 缓解措施           |
| --------------------- | ---- | ------------------ |
| 依赖 Environment Mode | 高   | 先完成 EPIC-P0-001 |
| 审批超时处理          | 中   | 明确超时行为       |
| WebSocket 连接不稳定  | 中   | 降级为轮询         |

## 里程碑

- **开始日期**: Week 1 Day 3 (与 EPIC-001 并行)
- **目标完成**: Week 2 Day 2
- **关键检查点**: Week 1 Day 5 (核心审批流程)

---

**估算工作量**: 5.5 人天 **优先级**: P0 最高
