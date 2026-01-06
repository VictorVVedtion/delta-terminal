# P0 Roadmap

> **版本**: v1.0 **创建日期**: 2026-01-05 **迭代周期**: 4 周

---

## 迭代概览

| 指标        | 数值             |
| ----------- | ---------------- |
| 迭代周期    | 4 周 (20 工作日) |
| 总 Story 数 | 29               |
| 总估算      | 25 人天          |
| Epic 数量   | 4                |

## 依赖关系图

```
EPIC-P0-004 (Binance)
       │
       ├──────────────────────┐
       ▼                      ▼
EPIC-P0-001 (Environment)  EPIC-P0-003 (Kill Switch)
       │                      │
       ▼                      │
EPIC-P0-002 (Approval) ◄──────┘
```

---

## 时间线

### Week 1: 基础设施

**主题**: 环境模式 + Binance API 基础

| 日期    | Epic     | Story                             | 工作量 | 负责人 | 状态 |
| ------- | -------- | --------------------------------- | ------ | ------ | ---- |
| Day 1   | EPIC-001 | STORY-001: 环境模式类型定义       | 0.5d   | -      | Todo |
| Day 1   | EPIC-004 | STORY-021: Binance API 客户端重构 | 1d     | -      | Todo |
| Day 2   | EPIC-001 | STORY-002: 环境模式状态管理       | 1d     | -      | Todo |
| Day 2-3 | EPIC-004 | STORY-022: 订单提交 API           | 1.5d   | -      | Todo |
| Day 3   | EPIC-001 | STORY-003: 环境模式切换 API       | 1d     | -      | Todo |
| Day 4   | EPIC-001 | STORY-004: 环境模式 UI 顶部栏     | 1d     | -      | Todo |
| Day 4   | EPIC-004 | STORY-023: 订单取消 API           | 1d     | -      | Todo |
| Day 5   | EPIC-001 | STORY-005: 环境切换确认弹窗       | 0.5d   | -      | Todo |
| Day 5   | EPIC-001 | STORY-006: 环境模式权限校验       | 1d     | -      | Todo |

**Week 1 交付物**:

- [x] 4 环境模式定义完成
- [x] 环境模式 UI 可用
- [x] Binance 订单提交/取消 API 完成

---

### Week 2: 安全机制

**主题**: 审批策略 + Kill Switch

| 日期    | Epic     | Story                            | 工作量 | 负责人 | 状态 |
| ------- | -------- | -------------------------------- | ------ | ------ | ---- |
| Day 1   | EPIC-002 | STORY-007: 审批策略类型定义      | 0.5d   | -      | Todo |
| Day 1   | EPIC-003 | STORY-014: Kill Switch 类型增强  | 0.5d   | -      | Todo |
| Day 1-2 | EPIC-004 | STORY-024: 订单查询 API          | 1d     | -      | Todo |
| Day 2   | EPIC-002 | STORY-008: 审批策略配置 UI       | 1d     | -      | Todo |
| Day 2-3 | EPIC-003 | STORY-015: AgentStore 停止所有   | 1d     | -      | Todo |
| Day 3   | EPIC-002 | STORY-009: 审批请求队列          | 1d     | -      | Todo |
| Day 3-4 | EPIC-003 | STORY-016: Exchange API 取消订单 | 1.5d   | -      | Todo |
| Day 4   | EPIC-002 | STORY-010: 审批弹窗组件          | 1d     | -      | Todo |
| Day 4-5 | EPIC-003 | STORY-017: Kill Switch 执行器    | 1d     | -      | Todo |
| Day 5   | EPIC-002 | STORY-011: 审批决策 API          | 1d     | -      | Todo |

**Week 2 交付物**:

- [x] 审批策略配置完成
- [x] Kill Switch 核心功能完成
- [x] 订单查询 API 完成

---

### Week 3: 集成与完善

**主题**: 功能集成 + WebSocket + 切换逻辑

| 日期    | Epic     | Story                           | 工作量 | 负责人 | 状态 |
| ------- | -------- | ------------------------------- | ------ | ------ | ---- |
| Day 1   | EPIC-002 | STORY-012: 阈值配置 UI          | 0.5d   | -      | Todo |
| Day 1   | EPIC-002 | STORY-013: 审批超时自动拒绝     | 0.5d   | -      | Todo |
| Day 1   | EPIC-003 | STORY-018: Kill Switch UI 增强  | 0.5d   | -      | Todo |
| Day 1-2 | EPIC-004 | STORY-025: 持仓查询完善         | 1d     | -      | Todo |
| Day 2   | EPIC-003 | STORY-019: 执行结果反馈 UI      | 0.5d   | -      | Todo |
| Day 2   | EPIC-003 | STORY-020: Kill Switch 日志记录 | 0.5d   | -      | Todo |
| Day 2   | EPIC-004 | STORY-026: 余额同步完善         | 0.5d   | -      | Todo |
| Day 2-3 | EPIC-004 | STORY-027: WebSocket 订单状态   | 1d     | -      | Todo |
| Day 3-4 | EPIC-004 | STORY-028: 订单执行错误处理     | 1d     | -      | Todo |
| Day 4-5 | EPIC-004 | STORY-029: 模拟→实盘切换        | 1d     | -      | Todo |

**Week 3 交付物**:

- [x] 全部 4 个 Epic 功能完成
- [x] WebSocket 实时更新
- [x] 模拟→实盘切换流程

---

### Week 4: 测试与上线

**主题**: 端到端测试 + 安全审计 + 上线准备

| 日期    | 任务     | 说明                       | 负责人 | 状态 |
| ------- | -------- | -------------------------- | ------ | ---- |
| Day 1-2 | E2E 测试 | 全流程端到端测试           | -      | Todo |
| Day 2-3 | 安全审计 | API 密钥安全、风控规则验证 | -      | Todo |
| Day 3-4 | Bug 修复 | 测试发现的问题修复         | -      | Todo |
| Day 4   | 文档更新 | 更新用户指南               | -      | Todo |
| Day 5   | 上线准备 | 配置检查、灰度发布         | -      | Todo |

**Week 4 交付物**:

- [x] E2E 测试通过
- [x] 安全审计通过
- [x] MVP Ready to Launch

---

## 里程碑检查点

| 日期      | 检查点       | 交付物                      | 验收标准                         |
| --------- | ------------ | --------------------------- | -------------------------------- |
| Week 1 末 | 基础设施完成 | 环境模式 + Binance 基础 API | 可以切换环境，可以提交订单       |
| Week 2 末 | 安全机制完成 | 审批 + Kill Switch          | 审批流程可用，Kill Switch 可触发 |
| Week 3 末 | 功能集成完成 | 全流程可用                  | 创建→回测→模拟→实盘 全流程跑通   |
| Week 4 末 | MVP Ready    | 可上线版本                  | 安全审计通过，E2E 测试通过       |

---

## 风险与依赖

| 风险/依赖              | 概率 | 影响 | 缓解措施         | 责任人 |
| ---------------------- | ---- | ---- | ---------------- | ------ |
| Binance API 集成延期   | 中   | 高   | 预留 2 天 buffer | TBD    |
| 环境模式与现有逻辑冲突 | 低   | 中   | 渐进式重构       | TBD    |
| Kill Switch 测试不充分 | 中   | 高   | 模拟各种故障场景 | TBD    |
| 审批流程用户体验不佳   | 低   | 中   | 用户测试反馈     | TBD    |

---

## 资源分配

| 角色     | 人数 | 主要职责            |
| -------- | ---- | ------------------- |
| 全栈开发 | 1-2  | Epic 1-4 实现       |
| 前端开发 | 1    | UI 组件 + 状态管理  |
| 后端开发 | 1    | API + Exchange 集成 |
| QA       | 0.5  | 测试 + 安全审计     |

**建议配置**: 2 人 4 周，或 3 人 3 周

---

## 成功标准

### 功能验收

- [ ] 用户可以在 4 种环境模式之间切换
- [ ] 用户可以配置 4 种审批策略
- [ ] Kill Switch 可以在 5 秒内停止所有交易
- [ ] 可以在币安实盘执行订单
- [ ] 创建→回测→模拟→实盘 全流程可用

### 性能指标

- [ ] 订单提交延迟 < 500ms
- [ ] 余额同步延迟 < 5s
- [ ] Kill Switch 响应 < 1s

### 安全指标

- [ ] API 密钥 AES-256 加密存储
- [ ] live-guard 模式必须审批
- [ ] Kill Switch 有误触发保护

---

## 附录: Story 总览

| Story ID  | 标题                   | Epic     | 工作量 |
| --------- | ---------------------- | -------- | ------ |
| STORY-001 | 环境模式类型定义       | EPIC-001 | 0.5d   |
| STORY-002 | 环境模式状态管理       | EPIC-001 | 1d     |
| STORY-003 | 环境模式切换 API       | EPIC-001 | 1d     |
| STORY-004 | 环境模式 UI 顶部栏     | EPIC-001 | 1d     |
| STORY-005 | 环境切换确认弹窗       | EPIC-001 | 0.5d   |
| STORY-006 | 环境模式权限校验       | EPIC-001 | 1d     |
| STORY-007 | 审批策略类型定义       | EPIC-002 | 0.5d   |
| STORY-008 | 审批策略配置 UI        | EPIC-002 | 1d     |
| STORY-009 | 审批请求队列           | EPIC-002 | 1d     |
| STORY-010 | 审批弹窗组件           | EPIC-002 | 1d     |
| STORY-011 | 审批决策 API           | EPIC-002 | 1d     |
| STORY-012 | 阈值配置 UI            | EPIC-002 | 0.5d   |
| STORY-013 | 审批超时自动拒绝       | EPIC-002 | 0.5d   |
| STORY-014 | Kill Switch 类型增强   | EPIC-003 | 0.5d   |
| STORY-015 | AgentStore 停止所有    | EPIC-003 | 1d     |
| STORY-016 | Exchange API 取消订单  | EPIC-003 | 1.5d   |
| STORY-017 | Kill Switch 执行器     | EPIC-003 | 1d     |
| STORY-018 | Kill Switch UI 增强    | EPIC-003 | 0.5d   |
| STORY-019 | 执行结果反馈 UI        | EPIC-003 | 0.5d   |
| STORY-020 | Kill Switch 日志记录   | EPIC-003 | 0.5d   |
| STORY-021 | Binance API 客户端重构 | EPIC-004 | 1d     |
| STORY-022 | 订单提交 API           | EPIC-004 | 1.5d   |
| STORY-023 | 订单取消 API           | EPIC-004 | 1d     |
| STORY-024 | 订单查询 API           | EPIC-004 | 1d     |
| STORY-025 | 持仓查询完善           | EPIC-004 | 1d     |
| STORY-026 | 余额同步完善           | EPIC-004 | 0.5d   |
| STORY-027 | WebSocket 订单状态     | EPIC-004 | 1d     |
| STORY-028 | 订单执行错误处理       | EPIC-004 | 1d     |
| STORY-029 | 模拟→实盘切换          | EPIC-004 | 1d     |

**总计**: 25 人天

---

**创建日期**: 2026-01-05 **维护者**: Delta Terminal Team
