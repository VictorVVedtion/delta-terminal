# Story S07: 多因子策略构建

## Status

**Done** - 已完成

> **完成时间**: 2026-01-03
> **实现内容**:
> - shared/common-types/src/multi-factor.ts - 多因子类型定义 (~450行)
> - frontend/web-app/src/components/strategy/multi-factor/ConditionTree.tsx - 条件树可视化
> - frontend/web-app/src/components/strategy/multi-factor/ConditionEditor.tsx - 条件编辑器
> - frontend/web-app/src/components/strategy/multi-factor/FactorWeightConfig.tsx - 权重配置
> - frontend/web-app/src/components/strategy/multi-factor/FactorContributionChart.tsx - 贡献度图表
> - frontend/web-app/src/components/strategy/multi-factor/ConflictWarning.tsx - 冲突警告
> - frontend/web-app/src/lib/conflictDetector.ts - 冲突检测引擎
> - frontend/web-app/src/lib/scoreCalculator.ts - 综合评分计算

---

## Story

**As a** 进阶交易用户,
**I want** 组合多个技术指标并配置各因子权重,
**so that** 我可以创建更复杂、更稳健的交易策略，提高策略的准确性和适应性。

---

## Metadata

| 属性 | 值 |
|------|-----|
| **优先级** | P1 |
| **Epic** | Epic 3: 策略创建与回测 |
| **Feature** | Feature 3.4: 多因子策略构建 |
| **关联 US** | US-3.4.1 (组合多个技术指标), US-3.4.2 (因子权重配置) |
| **依赖** | Feature 1.1 AI 对话, Feature 3.1 策略类型 |
| **估算工时** | 5-8 天 |
| **场景映射** | S07 多因子策略构建 |

---

## Acceptance Criteria

### AC-1: 多条件组合 (US-3.4.1)

**Given** 用户在策略创建界面
**When** 用户添加多个技术指标条件
**Then** 系统应支持 AND/OR 逻辑组合这些条件

- [ ] 支持 AND 逻辑：所有条件同时满足才触发
- [ ] 支持 OR 逻辑：任一条件满足即触发
- [ ] 条件组合数量上限：最多 10 个条件
- [ ] 每个条件可独立启用/禁用

### AC-2: 嵌套条件支持 (US-3.4.1)

**Given** 用户需要创建复杂条件逻辑
**When** 用户添加嵌套条件组
**Then** 系统应支持条件组嵌套

- [ ] 支持括号嵌套，如：`(RSI<30 AND MACD金叉) OR 突破布林带上轨`
- [ ] 最大嵌套深度：3 层
- [ ] 嵌套组可拖拽调整层级
- [ ] 嵌套组可折叠/展开

### AC-3: 可视化条件树 (US-3.4.1)

**Given** 用户已配置多个条件
**When** 用户查看条件配置
**Then** 系统应以可视化条件树形式展示

- [ ] 树状结构清晰展示条件层级关系
- [ ] AND 节点用蓝色连接线表示
- [ ] OR 节点用橙色连接线表示
- [ ] 条件节点显示指标名称、参数和阈值
- [ ] 支持点击节点编辑条件详情

### AC-4: 条件冲突检测 (US-3.4.1)

**Given** 用户配置了多个条件
**When** 条件之间存在逻辑冲突
**Then** 系统应检测并提示冲突

- [ ] 检测矛盾条件：如 `RSI > 70 AND RSI < 30` (永不满足)
- [ ] 检测冗余条件：如 `RSI > 50 AND RSI > 30` (第二个冗余)
- [ ] 检测互斥条件：如 `价格 > X AND 价格 < X`
- [ ] 冲突提示显示在条件树旁，标注冲突类型
- [ ] 用户可选择忽略警告或修正

### AC-5: 实时历史匹配预览 (US-3.4.1)

**Given** 用户配置了条件组合
**When** 条件变更时
**Then** 系统应实时预览符合条件的历史 K 线数量

- [ ] 显示过去 30/90/180 天符合条件的信号次数
- [ ] 显示信号分布热力图 (按月/周)
- [ ] 条件过于宽松时警告 (信号 > 100 次/月)
- [ ] 条件过于严格时警告 (信号 < 1 次/月)

### AC-6: 因子权重配置 (US-3.4.2)

**Given** 用户需要为因子分配权重
**When** 用户进入权重配置模式
**Then** 系统应支持 0-100 权重配置

- [ ] 每个因子可设置 0-100 权重值
- [ ] 权重滑块支持拖拽和数字输入
- [ ] 显示权重占比百分比 (自动归一化)
- [ ] 权重为 0 时因子不参与计算
- [ ] 支持锁定权重 (锁定后不参与自动归一化)

### AC-7: 预设权重模板 (US-3.4.2)

**Given** 用户不熟悉权重配置
**When** 用户选择预设模板
**Then** 系统应应用对应的权重配置

- [ ] 提供「趋势型」模板：MA/MACD 权重高 (60%)，动量指标低
- [ ] 提供「动量型」模板：RSI/KDJ 权重高 (60%)，趋势指标低
- [ ] 提供「均衡型」模板：所有因子权重相等
- [ ] 提供「波动型」模板：布林带/ATR 权重高 (50%)
- [ ] 模板可一键应用，也可基于模板微调

### AC-8: 综合评分与触发阈值 (US-3.4.2)

**Given** 用户配置了因子权重
**When** 设置触发阈值
**Then** 系统应基于加权评分判断信号

- [ ] 综合评分范围：0-100 分
- [ ] 触发阈值可配置 (默认 70 分)
- [ ] 实时显示当前市场综合评分
- [ ] 评分达到阈值时触发买入/卖出信号
- [ ] 显示各因子对当前评分的贡献度

### AC-9: 因子贡献度分析 (US-3.4.2)

**Given** 用户进行了回测
**When** 查看回测结果
**Then** 系统应展示各因子贡献度分析

- [ ] 饼图显示各因子对收益的贡献比例
- [ ] 柱状图显示各因子信号准确率
- [ ] 表格列出因子有效性排名
- [ ] 标注表现最佳和最差的因子
- [ ] 提供优化建议 (如：建议降低 XX 因子权重)

---

## Tasks / Subtasks

### Phase 1: 基础条件组合 (3 天)

- [ ] **Task 1.1: 条件组合数据模型** (AC: 1, 2)
  - [ ] 定义 `FactorCondition` 类型 (指标类型、参数、操作符、阈值)
  - [ ] 定义 `ConditionGroup` 类型 (逻辑关系、子条件/子组)
  - [ ] 定义 `MultiFactorStrategy` 策略配置类型
  - [ ] 创建 `shared/common-types/src/multi-factor.ts` 类型文件

- [ ] **Task 1.2: 条件树可视化组件** (AC: 3)
  - [ ] 创建 `ConditionTree.tsx` 组件
  - [ ] 实现树状结构渲染 (递归组件)
  - [ ] 实现 AND/OR 连接线样式区分
  - [ ] 实现节点折叠/展开交互
  - [ ] 实现节点点击编辑功能

- [ ] **Task 1.3: 条件编辑器组件** (AC: 1)
  - [ ] 创建 `ConditionEditor.tsx` 组件
  - [ ] 实现指标类型选择 (下拉菜单)
  - [ ] 实现参数配置 (如 RSI 周期、MA 周期)
  - [ ] 实现操作符选择 (>, <, =, >=, <=, 交叉)
  - [ ] 实现阈值输入 (数字输入或动态值)

### Phase 2: 冲突检测与预览 (2 天)

- [ ] **Task 2.1: 条件冲突检测引擎** (AC: 4)
  - [ ] 创建 `conflictDetector.ts` 工具函数
  - [ ] 实现矛盾条件检测算法
  - [ ] 实现冗余条件检测算法
  - [ ] 实现互斥条件检测算法
  - [ ] 返回冲突详情和建议

- [ ] **Task 2.2: 历史信号预览** (AC: 5)
  - [ ] 创建 `SignalPreview.tsx` 组件
  - [ ] 调用回测引擎计算历史信号
  - [ ] 显示信号统计数据
  - [ ] 实现信号分布热力图
  - [ ] 实现过于宽松/严格警告

### Phase 3: 因子权重系统 (2 天)

- [ ] **Task 3.1: 权重配置组件** (AC: 6)
  - [ ] 创建 `FactorWeightConfig.tsx` 组件
  - [ ] 实现权重滑块 (复用 ParamSlider)
  - [ ] 实现权重锁定功能
  - [ ] 实现自动归一化计算
  - [ ] 显示权重占比百分比

- [ ] **Task 3.2: 预设模板系统** (AC: 7)
  - [ ] 创建 `weightTemplates.ts` 模板定义
  - [ ] 实现模板选择 UI
  - [ ] 实现模板应用逻辑
  - [ ] 支持基于模板自定义

- [ ] **Task 3.3: 综合评分计算** (AC: 8)
  - [ ] 创建 `scoreCalculator.ts` 评分引擎
  - [ ] 实现加权评分算法
  - [ ] 实现实时评分更新
  - [ ] 实现触发阈值判断

### Phase 4: 贡献度分析 (1 天)

- [ ] **Task 4.1: 因子贡献度分析** (AC: 9)
  - [ ] 创建 `FactorContributionChart.tsx` 组件
  - [ ] 实现贡献度饼图 (使用 Recharts)
  - [ ] 实现准确率柱状图
  - [ ] 实现有效性排名表格
  - [ ] 生成优化建议文案

---

## Dev Notes

### 支持的因子类型

| 因子类别 | 指标 | 参数 | 信号条件 |
|---------|------|------|---------|
| **趋势指标** | MA (均线) | 周期 (5-200) | 金叉/死叉、价格突破 |
| | EMA (指数均线) | 周期 (5-200) | 金叉/死叉、价格突破 |
| | MACD | 快线/慢线/信号线周期 | 金叉/死叉、柱状背离 |
| | ADX | 周期 (14) | > 阈值 (趋势强度) |
| **动量指标** | RSI | 周期 (14) | 超买 (>70) / 超卖 (<30) |
| | KDJ | K/D/J 周期 | 金叉/死叉、超买超卖 |
| | CCI | 周期 (20) | 超买 (>100) / 超卖 (<-100) |
| | 威廉指标 | 周期 (14) | 超买/超卖 |
| **波动指标** | 布林带 | 周期、标准差倍数 | 突破上/下轨、回归中轨 |
| | ATR | 周期 (14) | 波动阈值判断 |
| **成交量** | OBV | - | 趋势确认 |
| | 成交量均线 | 周期 | 放量/缩量 |
| **价格形态** | 突破前高/低 | 回看周期 | 价格突破 |
| | 关键价位 | 自定义价位 | 突破/回落 |
| **时间条件** | 特定时段 | 开始/结束时间 | 时间范围内 |
| | 周期性 | 周几/几号 | 周期匹配 |

### 数据模型设计

```typescript
// shared/common-types/src/multi-factor.ts

/** 因子条件 */
export interface FactorCondition {
  id: string;
  type: FactorType;           // 指标类型
  params: FactorParams;       // 指标参数
  operator: ConditionOperator; // 比较操作符
  threshold: number | 'cross'; // 阈值或交叉信号
  enabled: boolean;           // 是否启用
  weight: number;             // 权重 (0-100)
}

/** 因子类型 */
export type FactorType =
  | 'MA' | 'EMA' | 'MACD' | 'ADX'        // 趋势
  | 'RSI' | 'KDJ' | 'CCI' | 'WILLIAMS'   // 动量
  | 'BOLL' | 'ATR'                        // 波动
  | 'OBV' | 'VOL_MA'                      // 成交量
  | 'PRICE_BREAKOUT' | 'KEY_LEVEL'        // 价格形态
  | 'TIME_RANGE' | 'TIME_PERIODIC';       // 时间

/** 操作符 */
export type ConditionOperator =
  | '>' | '<' | '=' | '>=' | '<='         // 数值比较
  | 'CROSS_UP' | 'CROSS_DOWN'             // 交叉
  | 'BREAKOUT' | 'BREAKDOWN';             // 突破

/** 条件组 */
export interface ConditionGroup {
  id: string;
  logic: 'AND' | 'OR';
  children: (FactorCondition | ConditionGroup)[];
}

/** 多因子策略配置 */
export interface MultiFactorStrategy {
  id: string;
  name: string;
  rootCondition: ConditionGroup;
  triggerScore: number;       // 触发阈值 (0-100)
  weightMode: 'equal' | 'custom' | 'template';
  templateId?: string;        // 使用的模板 ID
}
```

### 权重模板定义

```typescript
// 预设权重模板
export const weightTemplates = {
  trend: {
    id: 'trend',
    name: '趋势型',
    description: '适合单边趋势行情，侧重趋势指标',
    weights: {
      MA: 25, EMA: 15, MACD: 20, ADX: 10,
      RSI: 10, BOLL: 10, VOL_MA: 10
    }
  },
  momentum: {
    id: 'momentum',
    name: '动量型',
    description: '适合震荡行情，侧重超买超卖信号',
    weights: {
      RSI: 25, KDJ: 20, CCI: 15,
      MA: 10, MACD: 10, BOLL: 10, VOL_MA: 10
    }
  },
  balanced: {
    id: 'balanced',
    name: '均衡型',
    description: '各指标权重相等，适合通用场景',
    weights: {} // 自动平均分配
  },
  volatility: {
    id: 'volatility',
    name: '波动型',
    description: '侧重波动率指标，适合突破策略',
    weights: {
      BOLL: 30, ATR: 20,
      PRICE_BREAKOUT: 20, MA: 15, VOL_MA: 15
    }
  }
};
```

### UI 组件结构

```
frontend/web-app/src/components/strategy/
├── multi-factor/
│   ├── index.ts                    # 导出
│   ├── ConditionTree.tsx           # 条件树可视化
│   ├── ConditionNode.tsx           # 条件节点
│   ├── ConditionEditor.tsx         # 条件编辑器
│   ├── ConditionGroupEditor.tsx    # 条件组编辑器
│   ├── FactorWeightConfig.tsx      # 权重配置
│   ├── WeightTemplateSelector.tsx  # 模板选择器
│   ├── SignalPreview.tsx           # 信号预览
│   ├── ConflictWarning.tsx         # 冲突警告
│   └── FactorContributionChart.tsx # 贡献度图表
```

### 关键算法

**1. 条件冲突检测**

```typescript
function detectConflicts(group: ConditionGroup): Conflict[] {
  const conflicts: Conflict[] = [];
  const conditions = flattenConditions(group);

  // 检测同一指标的矛盾条件
  const byType = groupBy(conditions, 'type');
  for (const [type, items] of Object.entries(byType)) {
    // RSI > 70 AND RSI < 30 => 矛盾
    if (items.some(c => c.operator === '>' && c.threshold >= 70) &&
        items.some(c => c.operator === '<' && c.threshold <= 30)) {
      conflicts.push({ type: 'contradiction', factors: items });
    }
    // RSI > 50 AND RSI > 30 => 冗余
    // ...
  }
  return conflicts;
}
```

**2. 加权评分计算**

```typescript
function calculateScore(
  factors: FactorCondition[],
  marketData: MarketData
): number {
  let totalWeight = 0;
  let weightedScore = 0;

  for (const factor of factors.filter(f => f.enabled && f.weight > 0)) {
    const signal = evaluateFactor(factor, marketData); // 0 或 1
    weightedScore += signal * factor.weight;
    totalWeight += factor.weight;
  }

  return totalWeight > 0 ? (weightedScore / totalWeight) * 100 : 0;
}
```

### 文件路径清单

| 文件 | 路径 | 类型 |
|------|------|------|
| 类型定义 | `shared/common-types/src/multi-factor.ts` | 新建 |
| 条件树组件 | `frontend/web-app/src/components/strategy/multi-factor/ConditionTree.tsx` | 新建 |
| 条件编辑器 | `frontend/web-app/src/components/strategy/multi-factor/ConditionEditor.tsx` | 新建 |
| 权重配置 | `frontend/web-app/src/components/strategy/multi-factor/FactorWeightConfig.tsx` | 新建 |
| 模板定义 | `frontend/web-app/src/lib/weightTemplates.ts` | 新建 |
| 冲突检测 | `frontend/web-app/src/lib/conflictDetector.ts` | 新建 |
| 评分计算 | `frontend/web-app/src/lib/scoreCalculator.ts` | 新建 |
| 贡献度图表 | `frontend/web-app/src/components/strategy/multi-factor/FactorContributionChart.tsx` | 新建 |

### 设计系统参考

- 条件树连接线：AND 用 `--rb-cyan` (#0EECBC)，OR 用 `--rb-yellow` (#E8BD30)
- 冲突警告：使用 `--rb-red` (#DD3C41) 背景
- 权重滑块：复用 `ParamSlider` 组件
- 图表：使用 Recharts 库，配色与 RiverBit 一致

---

## Testing

### 测试文件位置

```
frontend/web-app/src/components/strategy/multi-factor/__tests__/
├── ConditionTree.test.tsx
├── ConditionEditor.test.tsx
├── FactorWeightConfig.test.tsx
└── conflictDetector.test.ts
```

### 测试用例

**1. ConditionTree 组件测试**
- 正确渲染单层条件列表
- 正确渲染嵌套条件组
- AND/OR 连接线样式区分
- 节点折叠/展开功能
- 节点点击触发编辑回调

**2. 冲突检测测试**
- 检测 RSI > 70 AND RSI < 30 为矛盾
- 检测 RSI > 50 AND RSI > 30 为冗余
- 无冲突时返回空数组
- 多个冲突时全部检出

**3. 权重配置测试**
- 权重滑块正确更新值
- 锁定权重不参与归一化
- 模板应用正确设置权重
- 总权重自动归一化到 100%

**4. 评分计算测试**
- 所有因子满足时评分 100
- 所有因子不满足时评分 0
- 权重 0 的因子不参与计算
- 边界条件处理正确

---

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-30 | 1.0 | 初始 Story 创建，基于 Feature 3.4 需求 | PM Sarah |

---

## References

- PRD Feature 3.4: `/docs/prd/features.md` (Line 840-890)
- US-3.4.1: 组合多个技术指标
- US-3.4.2: 因子权重配置
- 依赖 Feature 1.1: AI 对话交易助手
- 依赖 Feature 3.1: 多样化策略类型
