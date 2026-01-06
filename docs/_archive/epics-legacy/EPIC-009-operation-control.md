# Epic 009: 操作控制增强 - Brownfield Enhancement

> 为 Delta Terminal 添加手动干预面板和版本回滚功能

---

## Epic 元数据

| 属性         | 值                               |
| ------------ | -------------------------------- |
| Epic ID      | EPIC-009                         |
| 名称         | 操作控制增强 (Operation Control) |
| 类型         | Brownfield Enhancement           |
| 优先级       | P1 (高)                          |
| 预估 Stories | 3                                |
| 创建日期     | 2025-12-26                       |
| PRD 参考     | Feature S24, S25                 |
| 前置依赖     | EPIC-001 ✅, EPIC-003 ✅         |

---

## Epic Goal

**赋予用户对运行策略的精细控制能力,支持实时参数调整、紧急操作和策略版本管理。**

核心功能:

1. **手动干预面板** (S24) - 实时调整参数、执行紧急操作、记录干预历史
2. **版本回滚** (S25) - 查看策略版本历史、一键回滚、版本对比

---

## 现有系统上下文

### 技术栈

- **框架**: Next.js 15 + React 19 + TypeScript
- **状态管理**: Zustand
- **UI 组件**: Shadcn/ui + TailwindCSS + RiverBit Design System
- **A2UI 控件**: ParamControl, ParamSlider, ParamToggle, ParamButtonGroup

### 相关现有组件

| 组件                | 路径                                        | 功能                                |
| ------------------- | ------------------------------------------- | ----------------------------------- |
| CanvasPanel         | `components/canvas/CanvasPanel.tsx`         | 策略提案滑出面板 (包含参数编辑逻辑) |
| MonitorCanvas       | `components/canvas/MonitorCanvas.tsx`       | 策略监控面板 (包含暂停/停止操作)    |
| DeployCanvas        | `components/canvas/DeployCanvas.tsx`        | 部署确认面板                        |
| ParamControl        | `components/a2ui/controls/ParamControl.tsx` | 统一参数控制组件                    |
| useParamConstraints | `hooks/useParamConstraints.ts`              | 参数约束验证 Hook                   |
| AgentStore          | `store/agent.ts`                            | Agent 状态管理                      |
| StrategyStore       | `store/strategy.ts`                         | 策略数据管理 (需创建)               |

### 现有参数编辑机制

CanvasPanel 已实现:

- ✅ 核心参数 (L1) 和高级参数 (L2) 分离展示
- ✅ `ParamControl` 统一控制组件 (支持 slider, toggle, select, text 等)
- ✅ 实时参数验证 (`useParamConstraints`)
- ✅ 参数重置功能
- ✅ 修改后提交流程

MonitorCanvas 已实现:

- ✅ 暂停/恢复/停止策略操作
- ✅ 实时状态展示
- ✅ 持仓和交易记录

### 集成点

1. **MonitorCanvas 扩展** - 添加"参数调整"标签页
2. **StrategyStore 新增** - 版本历史管理
3. **API 层** - `lib/api.ts` 新增干预和版本相关接口
4. **InterventionStore** - 干预记录管理

---

## 增强详情

### PRD 规范摘要

#### S24. 手动干预面板

**场景**: 用户发现策略在特定市场条件下需要临时调整参数或执行紧急操作

**功能需求**:

1. **实时参数调整**
   - 显示当前策略的所有可调参数 (复用 `ParamControl` 机制)
   - 支持实时修改并生效 (不影响历史版本)
   - 显示调整前后参数对比
   - 参数验证 (复用 `useParamConstraints`)

2. **紧急操作按钮**
   - 🛑 平仓所有持仓 (Emergency Stop)
   - ⏸️ 暂停交易 (已在 MonitorCanvas 实现)
   - 🔄 重启策略 (清除状态重新开始)
   - 🚫 禁用新开仓 (仅允许平仓)

3. **干预历史记录**
   - 记录所有人工干预操作 (参数修改、紧急操作)
   - 时间戳、操作类型、操作前后状态
   - 支持导出干预日志

**UI 设计** (扩展 MonitorCanvas):

```
┌─────────────────────────────────────────────────┐
│ 策略监控 - 趋势追踪策略                            │
│ [概览] [持仓] [交易] [参数调整] [干预历史]          │ ← 新增标签页
├─────────────────────────────────────────────────┤
│                                                 │
│ 「参数调整」标签页                                │
│ ┌─────────────────────────────────────────────┐ │
│ │ ⚠️ 实时参数调整会立即影响策略行为                │ │
│ │                                             │ │
│ │ 核心参数                                     │ │
│ │ ───────────────────────────                  │ │
│ │ 止损百分比    [====●===] 5%  (原值: 3%)      │ │
│ │ 止盈百分比    [========●] 15% (原值: 10%)    │ │
│ │ 持仓数量      [==●======] 0.5 BTC (原值: 1)  │ │
│ │                                             │ │
│ │ 高级参数 (2) ▼                               │ │
│ │ ───────────────────────────                  │ │
│ │ 重新评估周期  [●========] 5min (原值: 15min) │ │
│ │ 信号强度阈值  [=====●===] 0.7  (原值: 0.5)  │ │
│ │                                             │ │
│ │ 参数验证                                     │ │
│ │ ✓ 所有参数在有效范围内                        │ │
│ │ ⚠️ 止损设置较为激进,建议谨慎调整              │ │
│ │                                             │ │
│ │         [重置] [预览影响] [应用参数修改]      │ │
│ └─────────────────────────────────────────────┘ │
│                                                 │
│ 紧急操作                                         │
│ ┌─────────────────────────────────────────────┐ │
│ │ 🛑 平仓所有持仓    🚫 禁用新开仓              │ │
│ │ 🔄 重启策略        ⏸️ 暂停策略               │ │
│ └─────────────────────────────────────────────┘ │
│                                                 │
└─────────────────────────────────────────────────┘

「干预历史」标签页
┌─────────────────────────────────────────────────┐
│ 干预记录 (最近 20 条)                   [导出CSV] │
├─────────────────────────────────────────────────┤
│ 2025-12-26 14:23:45 | 参数调整                   │
│ └ 止损百分比: 3% → 5% (原因: 市场波动加剧)       │
│                                                 │
│ 2025-12-26 13:10:12 | 紧急操作                   │
│ └ 执行: 平仓所有持仓 (原因: 交易所异常)          │
│                                                 │
│ 2025-12-26 11:05:33 | 参数调整                   │
│ └ 持仓数量: 1.0 → 0.5 BTC (原因: 降低风险敞口)   │
└─────────────────────────────────────────────────┘
```

#### S25. 版本回滚

**场景**: 用户发现最新策略修改后表现不佳,希望回滚到之前的版本

**功能需求**:

1. **策略版本历史**
   - 记录每次参数修改为一个版本 (快照机制)
   - 显示版本列表: 时间、版本号、修改摘要、创建原因
   - 标记当前激活版本
   - 版本标签: `v1.0`, `v1.1`, `v2.0` (重大修改升级主版本)

2. **一键回滚**
   - 选择历史版本后点击"回滚"
   - 显示回滚前后参数对比
   - 二次确认 (避免误操作)
   - 回滚操作本身记录为新版本 (便于追溯)

3. **版本对比 Diff**
   - 并排对比两个版本的参数差异
   - 高亮显示变更的参数
   - 显示变更原因 (如果有记录)

**UI 设计** (新增 VersionHistoryCanvas):

```
┌─────────────────────────────────────────────────┐
│ 策略版本历史 - 趋势追踪策略                        │
├─────────────────────────────────────────────────┤
│ 版本列表                            [创建版本快照] │
│                                                 │
│ ┌─────────────────────────────────────────────┐ │
│ │ ● v2.1 (当前) - 2025-12-26 14:23            │ │
│ │   参数调整: 止损从 3% 调至 5%                  │ │
│ │   原因: 市场波动加剧                           │ │
│ │   [对比] [详情]                               │ │
│ ├─────────────────────────────────────────────┤ │
│ │ ○ v2.0 - 2025-12-25 18:30                   │ │
│ │   大版本升级: 新增动态止盈逻辑                  │ │
│ │   [回滚] [对比] [详情]                        │ │
│ ├─────────────────────────────────────────────┤ │
│ │ ○ v1.2 - 2025-12-24 10:15                   │ │
│ │   参数调整: 持仓数量从 1.0 降至 0.5 BTC        │ │
│ │   [回滚] [对比] [详情]                        │ │
│ ├─────────────────────────────────────────────┤ │
│ │ ○ v1.1 - 2025-12-23 16:40                   │ │
│ │   参数调整: 信号阈值优化                       │ │
│ │   [回滚] [对比] [详情]                        │ │
│ ├─────────────────────────────────────────────┤ │
│ │ ○ v1.0 - 2025-12-22 09:00 (初始部署)         │ │
│ │   Paper 模式部署                              │ │
│ │   [回滚] [对比] [详情]                        │ │
│ └─────────────────────────────────────────────┘ │
│                                                 │
└─────────────────────────────────────────────────┘

版本对比 (v2.1 vs v2.0)
┌─────────────────────────────────────────────────┐
│ 参数差异对比                                      │
│                                                 │
│ 止损百分比                                        │
│   v2.0: 3%                                      │
│   v2.1: 5% 🔺 +2%                              │
│                                                 │
│ 止盈百分比 (无变化)                               │
│   v2.0: 15%                                     │
│   v2.1: 15%                                     │
│                                                 │
│ 持仓数量 (无变化)                                 │
│   v2.0: 0.5 BTC                                 │
│   v2.1: 0.5 BTC                                 │
│                                                 │
│                                  [关闭] [回滚到 v2.0] │
└─────────────────────────────────────────────────┘
```

### 成功标准

1. ✅ MonitorCanvas 扩展包含"参数调整"和"干预历史"标签页
2. ✅ 支持实时修改策略参数并验证
3. ✅ 紧急操作按钮可正常执行
4. ✅ 干预历史完整记录并可导出
5. ✅ 版本历史列表正确展示
6. ✅ 版本回滚功能正常,含二次确认
7. ✅ 版本对比 Diff 正确显示参数差异

---

## Stories

### Story 9.1: InterventionPanel 参数调整面板

**标题**: 创建策略参数实时调整面板

**描述**: 在 MonitorCanvas 中新增"参数调整"标签页,支持实时修改运行中策略的参数。

**验收标准**:

- [ ] 扩展 MonitorCanvas,添加"参数调整"标签页
- [ ] 复用 `ParamControl` 组件展示可调参数
- [ ] 显示参数原值和当前值对比
- [ ] 集成 `useParamConstraints` 进行验证
- [ ] 提供"重置"、"预览影响"、"应用修改"按钮
- [ ] 参数修改后调用 API 并更新策略状态
- [ ] 参数修改记录到干预历史

**技术设计**:

```typescript
// components/intervention/InterventionPanel.tsx
interface InterventionPanelProps {
  agentId: string
  currentParams: InsightParam[]
  onParamsUpdate: (params: InsightParam[]) => Promise<void>
  onEmergencyAction: (action: EmergencyAction) => Promise<void>
}

type EmergencyAction =
  | 'close_all_positions' // 平仓所有持仓
  | 'disable_new_positions' // 禁用新开仓
  | 'restart_strategy' // 重启策略
  | 'pause_strategy' // 暂停策略
```

---

### Story 9.2: 紧急操作与干预历史

**标题**: 实现紧急操作按钮和干预历史记录

**描述**: 添加紧急操作执行逻辑,记录所有人工干预操作到历史日志。

**验收标准**:

- [ ] 实现 4 个紧急操作按钮 (平仓/禁用开仓/重启/暂停)
- [ ] 紧急操作需二次确认 (危险操作用 Dialog)
- [ ] 创建 `store/intervention.ts` 管理干预记录
- [ ] 干预历史展示最近 20 条记录
- [ ] 支持导出干预日志为 CSV
- [ ] 干预记录包含: 时间戳、操作类型、操作前后状态、原因 (可选)
- [ ] API 接口: `POST /api/agents/:id/emergency`, `GET /api/agents/:id/interventions`

**技术设计**:

```typescript
// types/intervention.ts
export interface InterventionRecord {
  id: string
  agentId: string
  timestamp: number
  type: 'param_change' | 'emergency_action'
  action?: EmergencyAction
  paramChanges?: {
    key: string
    oldValue: unknown
    newValue: unknown
  }[]
  reason?: string
  operator: string // 用户 ID 或名称
}

// store/intervention.ts
interface InterventionState {
  records: Map<string, InterventionRecord[]> // agentId -> records
  addRecord: (record: InterventionRecord) => void
  getRecordsByAgent: (agentId: string) => InterventionRecord[]
  exportRecords: (agentId: string) => void
}
```

---

### Story 9.3: 版本历史与回滚系统

**标题**: 实现策略版本管理和一键回滚

**描述**: 创建版本历史系统,支持策略快照、版本对比和回滚。

**验收标准**:

- [ ] 创建 `VersionHistoryCanvas.tsx` 版本历史面板
- [ ] 创建 `store/version.ts` 管理版本数据
- [ ] 显示版本列表 (版本号、时间、修改摘要)
- [ ] 实现版本对比功能 (并排 Diff)
- [ ] 实现一键回滚 (含二次确认)
- [ ] 回滚操作记录为新版本
- [ ] 版本号自动生成规则: 参数微调 +0.1, 重大修改 +1.0
- [ ] 支持手动创建版本快照 (带备注)
- [ ] API 接口: `GET /api/strategies/:id/versions`, `POST /api/strategies/:id/rollback`

**技术设计**:

```typescript
// types/version.ts
export interface StrategyVersion {
  id: string
  strategyId: string
  version: string // 'v1.0', 'v1.1', 'v2.0'
  timestamp: number
  params: InsightParam[]
  summary: string // 修改摘要
  reason?: string // 创建原因
  isActive: boolean
  createdBy: 'user' | 'system' // 手动快照 vs 自动快照
}

// components/canvas/VersionHistoryCanvas.tsx
interface VersionHistoryCanvasProps {
  strategyId: string
  isOpen: boolean
  onClose: () => void
  onRollback: (versionId: string) => Promise<void>
}

// components/version/VersionCompare.tsx
interface VersionCompareProps {
  version1: StrategyVersion
  version2: StrategyVersion
  onClose: () => void
}
```

---

## 兼容性要求

- [ ] MonitorCanvas 现有功能不受影响
- [ ] CanvasPanel 参数编辑机制保持向后兼容
- [ ] API 扩展不破坏现有端点
- [ ] 版本系统不影响现有部署流程
- [ ] 干预记录不影响性能 (异步记录)

---

## 风险缓解

### 主要风险

**实时参数修改可能导致策略行为异常,造成非预期损失**

### 缓解措施

1. **参数验证** - 复用 `useParamConstraints` 强制校验
2. **二次确认** - 关键操作 (平仓、重启) 需确认
3. **预览影响** - 修改前展示预期影响 (如可能触发止损)
4. **干预日志** - 完整记录便于事后审计
5. **版本回滚** - 支持快速恢复到稳定版本

### 回滚计划

1. 参数修改可立即回滚到上一版本
2. 紧急操作不可回滚 (如平仓已执行),但可重启策略
3. 版本历史保留至少 30 天,支持追溯

---

## Definition of Done

- [ ] 所有 3 个 Stories 完成并通过验收
- [ ] MonitorCanvas 参数调整功能正常
- [ ] 紧急操作按钮可正常执行
- [ ] 干预历史记录完整且可导出
- [ ] 版本历史列表正确展示
- [ ] 版本回滚功能正常
- [ ] 版本对比 Diff 正确
- [ ] 现有监控、部署功能回归测试通过
- [ ] TypeScript 类型检查通过
- [ ] 生产构建通过
- [ ] 无 P0/P1 级别 Bug

---

## 文件路径

| 文件                 | 路径                                              | 操作              |
| -------------------- | ------------------------------------------------- | ----------------- |
| InterventionPanel    | `components/intervention/InterventionPanel.tsx`   | 创建              |
| InterventionHistory  | `components/intervention/InterventionHistory.tsx` | 创建              |
| EmergencyActions     | `components/intervention/EmergencyActions.tsx`    | 创建              |
| VersionHistoryCanvas | `components/canvas/VersionHistoryCanvas.tsx`      | 创建              |
| VersionCompare       | `components/version/VersionCompare.tsx`           | 创建              |
| VersionList          | `components/version/VersionList.tsx`              | 创建              |
| InterventionStore    | `store/intervention.ts`                           | 创建              |
| VersionStore         | `store/version.ts`                                | 创建              |
| InterventionTypes    | `types/intervention.ts`                           | 创建              |
| VersionTypes         | `types/version.ts`                                | 创建              |
| MonitorCanvas        | `components/canvas/MonitorCanvas.tsx`             | 修改 (添加标签页) |
| API Client           | `lib/api.ts`                                      | 修改 (添加接口)   |

---

## 验证清单

### 范围验证

- [x] Epic 可在 3 个 Stories 内完成
- [x] 无需架构层面变更
- [x] 遵循现有 Canvas/A2UI 模式
- [x] 集成复杂度可控

### 风险评估

- [x] 对现有系统风险: 低 (扩展现有组件)
- [x] 回滚方案可行
- [x] 参数验证机制已存在
- [x] 团队熟悉 Canvas 和 Store 模式

### 完整性检查

- [x] Epic 目标清晰可实现
- [x] Stories 范围合理
- [x] 成功标准可衡量
- [x] 依赖已识别 (EPIC-001, EPIC-003)

---

## Story Manager 移交

**Story Manager 移交说明:**

请为此 Brownfield Epic 开发详细的用户故事。关键考虑事项:

- 这是对运行 **Next.js 15 + React 19 + Zustand** 的现有系统的增强
- **集成点**:
  - MonitorCanvas 扩展 (添加标签页)
  - CanvasPanel 参数编辑机制复用
  - API 客户端扩展 (干预和版本接口)
- **需遵循的现有模式**:
  - Canvas 滑出交互 (参考 `CanvasPanel.tsx`, `MonitorCanvas.tsx`)
  - A2UI 控件使用 (`ParamControl`, `useParamConstraints`)
  - RiverBit Design System 样式
- **关键兼容性要求**:
  - 现有监控、部署功能不受影响
  - 参数验证机制保持一致
  - 干预操作需二次确认
- 每个 Story 必须包含验证现有功能保持完整的测试

Epic 目标: **赋予用户精细控制策略的能力,同时保障操作安全性和可追溯性**

---

**创建时间**: 2025-12-26 **创建者**: BMad Analyst Agent **来源**: PRD S24, S25 场景分析
