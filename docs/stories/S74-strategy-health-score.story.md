# Story S74: 策略健康评分系统

## Status

**Done** - ✅ 已完成

### 实现情况

- **后端**: `backend/strategy-service/src/services/health-score.service.ts` (585行完整实现)
- **API 路由**: `backend/strategy-service/src/routes/health-score.ts`
- **前端类型**: `frontend/web-app/src/types/health-score.ts`
- **状态管理**: `frontend/web-app/src/store/healthScore.ts` (Zustand)
- **UI 组件**:
  - `StrategyHealthCard.tsx` - 主健康评分卡片
  - `HealthScoreRing.tsx` - 评分环形图
  - `HealthScoreGauge.tsx` - 评分仪表盘
  - `HealthRadarChart.tsx` - 雷达图
  - `HealthTrendChart.tsx` - 趋势图

---

## Story

**As a** 策略交易用户,
**I want** 直观了解每个策略的综合健康状况,
**so that** 我能及时发现潜在问题并采取优化措施，确保策略持续稳健运行。

---

## Metadata

| 属性 | 值 |
|------|-----|
| **Story ID** | S74 |
| **Epic** | Epic 4: 风险管理系统 |
| **Feature** | Feature 4.4: 策略健康评分系统 |
| **Priority** | P1 (高优先级，早期版本需要) |
| **Estimate** | 8 Story Points |
| **Dependencies** | Feature 3.2 回测引擎、Feature 4.3 异常监测、Strategy Service |
| **PRD Reference** | US-4.4.1, US-4.4.2 |

---

## Acceptance Criteria

### AC-1: 健康评分计算与显示

**Given** 用户有一个已运行的策略
**When** 用户进入策略详情页或策略列表
**Then** 系统显示该策略的 0-100 健康评分

- [ ] 评分范围为 0-100 整数
- [ ] 评分使用颜色编码: 80-100 绿色(健康)、60-79 黄色(一般)、40-59 橙色(警告)、0-39 红色(危险)
- [ ] 评分旁显示趋势指示器 (较上周 ↑/↓/→ 及变化值)
- [ ] 列表视图和详情视图均可见健康评分

### AC-2: 评分实时更新

**Given** 策略正在运行中
**When** 每小时整点时
**Then** 系统自动重新计算并更新健康评分

- [ ] 评分每小时自动刷新一次
- [ ] 前端通过 WebSocket 或轮询接收更新
- [ ] 评分更新时有视觉反馈 (如数字渐变动画)
- [ ] 用户可手动触发即时刷新

### AC-3: 五维度评分明细

**Given** 用户查看策略健康报告
**When** 系统展示评分详情
**Then** 显示 5 个评估维度的独立得分及权重

| 维度 | 权重 | 评估指标 |
|------|------|----------|
| 盈利能力 | 30% | 夏普比率、收益回撤比、胜率 |
| 风险控制 | 25% | 最大回撤、波动率、VaR |
| 策略稳定性 | 20% | 收益一致性、参数敏感度 |
| 执行质量 | 15% | 滑点、成交率、延迟 |
| 市场适应性 | 10% | 不同行情表现、相关性 |

- [ ] 每个维度显示 0-100 独立评分
- [ ] 使用进度条或仪表盘展示各维度得分
- [ ] 综合评分 = Σ(维度评分 × 权重)
- [ ] 点击维度可展开详细指标说明

### AC-4: 30天健康趋势图

**Given** 用户查看策略健康详情
**When** 系统渲染趋势图表
**Then** 显示近 30 天的健康评分变化曲线

- [ ] X 轴显示日期 (最近 30 天)
- [ ] Y 轴显示评分 (0-100)
- [ ] 支持时间范围切换: 7天/30天/90天
- [ ] 鼠标悬停显示当日具体评分和关键事件
- [ ] 标注重要事件点 (如参数调整、市场异常)

### AC-5: 评分低于阈值自动告警

**Given** 用户设置了健康评分告警阈值 (默认 60)
**When** 策略健康评分低于阈值
**Then** 系统触发告警通知

- [ ] 默认告警阈值为 60 分
- [ ] 用户可自定义阈值 (范围 30-80)
- [ ] 告警通过多渠道发送 (App 推送、邮件)
- [ ] 告警内容包含: 策略名、当前评分、下降原因摘要
- [ ] 连续 3 天低于阈值升级告警级别

### AC-6: 多策略雷达图对比

**Given** 用户选择多个策略进行对比
**When** 系统渲染对比视图
**Then** 显示雷达图展示各策略五维度对比

- [ ] 支持同时对比最多 5 个策略
- [ ] 雷达图清晰展示 5 个维度
- [ ] 每个策略使用不同颜色区分
- [ ] 图例显示策略名称和综合评分
- [ ] 突出显示最强/最弱维度

### AC-7: 改进建议

**Given** 策略健康评分计算完成
**When** 存在低于 70 分的维度
**Then** 系统提供针对性改进建议

- [ ] 每个低分维度提供 1-3 条改进建议
- [ ] 建议具体可执行 (如: "添加趋势过滤器"、"降低单笔仓位至 5%")
- [ ] 建议说明预期改进效果
- [ ] 提供"应用建议"快捷操作 (可选)

---

## Tasks / Subtasks

### Task 1: 健康评分计算引擎 (AC: 1, 3)

- [ ] **1.1** 在 `backend/strategy-service` 创建 `health-score` 模块
  - [ ] 创建 `health-score.service.ts` 服务类
  - [ ] 定义 `HealthScoreResult` 接口
  - [ ] 实现五维度评分算法

- [ ] **1.2** 实现各维度评分算法
  - [ ] 盈利能力评分: 夏普比率 (40%)、收益回撤比 (35%)、胜率 (25%)
  - [ ] 风险控制评分: 最大回撤 (40%)、波动率 (35%)、VaR (25%)
  - [ ] 策略稳定性评分: 收益一致性 (50%)、参数敏感度 (50%)
  - [ ] 执行质量评分: 滑点 (40%)、成交率 (40%)、延迟 (20%)
  - [ ] 市场适应性评分: 不同行情表现 (60%)、相关性 (40%)

- [ ] **1.3** 创建评分历史存储
  - [ ] 设计 `strategy_health_scores` 数据表
  - [ ] 实现评分历史记录保存
  - [ ] 支持查询历史评分 (最近 90 天)

### Task 2: 定时评分更新任务 (AC: 2)

- [ ] **2.1** 创建定时任务调度
  - [ ] 使用 BullMQ 创建 `health-score-update` 队列
  - [ ] 每小时整点触发评分计算
  - [ ] 支持按策略 ID 手动触发刷新

- [ ] **2.2** 实现评分变更通知
  - [ ] 评分更新后发送 WebSocket 事件
  - [ ] 定义 `health-score:updated` 事件格式
  - [ ] 前端订阅并更新 UI

### Task 3: 健康评分 API (AC: 1, 2, 4)

- [ ] **3.1** 创建 REST API 端点
  - [ ] `GET /api/strategies/:id/health-score` - 获取单策略健康评分
  - [ ] `GET /api/strategies/:id/health-score/history` - 获取历史评分
  - [ ] `POST /api/strategies/:id/health-score/refresh` - 手动刷新评分
  - [ ] `GET /api/strategies/health-scores/compare` - 多策略对比

- [ ] **3.2** 实现 API 响应格式
  ```typescript
  interface HealthScoreResponse {
    strategyId: string;
    overallScore: number;
    trend: 'up' | 'down' | 'stable';
    trendValue: number;
    dimensions: {
      profitability: DimensionScore;
      riskControl: DimensionScore;
      stability: DimensionScore;
      executionQuality: DimensionScore;
      marketAdaptability: DimensionScore;
    };
    suggestions: Suggestion[];
    updatedAt: string;
  }
  ```

### Task 4: 前端健康评分组件 (AC: 1, 3, 7)

- [ ] **4.1** 创建 `StrategyHealthScore.tsx` 主组件
  - [ ] 在 `frontend/web-app/src/components/strategy/` 创建文件
  - [ ] 实现评分数字显示 (带颜色编码)
  - [ ] 实现趋势指示器
  - [ ] 响应式设计 (卡片/紧凑两种模式)

- [ ] **4.2** 创建 `HealthScoreRadar.tsx` 雷达图组件
  - [ ] 使用 Recharts RadarChart
  - [ ] 支持单策略和多策略模式
  - [ ] 实现维度标签和得分显示
  - [ ] 添加交互: 悬停显示详情

- [ ] **4.3** 创建 `HealthScoreBreakdown.tsx` 明细组件
  - [ ] 五维度得分进度条展示
  - [ ] 权重标注
  - [ ] 展开/收起详细指标

- [ ] **4.4** 创建 `HealthSuggestions.tsx` 建议组件
  - [ ] 改进建议列表
  - [ ] 按优先级排序
  - [ ] "应用建议"操作按钮

### Task 5: 健康趋势图 (AC: 4)

- [ ] **5.1** 创建 `HealthScoreTrend.tsx` 趋势图组件
  - [ ] 使用 Recharts LineChart
  - [ ] X 轴日期格式化
  - [ ] Y 轴 0-100 范围
  - [ ] 参考线 (60 分警告线)

- [ ] **5.2** 实现时间范围切换
  - [ ] 7天/30天/90天切换按钮
  - [ ] 数据按时间范围筛选
  - [ ] 切换时平滑过渡动画

- [ ] **5.3** 添加事件标注
  - [ ] 标注参数调整事件
  - [ ] 标注市场异常事件
  - [ ] 悬停显示事件详情

### Task 6: 告警系统集成 (AC: 5)

- [ ] **6.1** 创建告警规则配置
  - [ ] 用户可配置告警阈值
  - [ ] 存储到用户偏好设置
  - [ ] 默认阈值 60 分

- [ ] **6.2** 实现告警触发逻辑
  - [ ] 评分低于阈值时触发告警
  - [ ] 告警防重复 (24 小时内同一策略只告警一次)
  - [ ] 连续低分升级告警级别

- [ ] **6.3** 告警通知发送
  - [ ] 集成 App 推送通道
  - [ ] 集成邮件通道
  - [ ] 告警内容模板

### Task 7: 多策略对比功能 (AC: 6)

- [ ] **7.1** 创建 `HealthScoreCompare.tsx` 对比页面
  - [ ] 策略多选器 (最多 5 个)
  - [ ] 雷达图对比视图
  - [ ] 表格对比视图

- [ ] **7.2** 实现对比分析
  - [ ] 突出最强/最弱策略
  - [ ] 各维度排名
  - [ ] 组合优化建议

### Task 8: 测试与文档

- [ ] **8.1** 单元测试
  - [ ] 评分计算算法测试
  - [ ] API 端点测试
  - [ ] 前端组件测试

- [ ] **8.2** 集成测试
  - [ ] 定时任务测试
  - [ ] WebSocket 通知测试
  - [ ] 告警触发测试

---

## Dev Notes

### 评分计算公式

#### 1. 盈利能力评分 (Profitability Score)

```typescript
// 权重: 30%
const profitabilityScore = (
  normalizeSharpe(sharpeRatio) * 0.40 +
  normalizeCalmar(calmarRatio) * 0.35 +
  normalizeWinRate(winRate) * 0.25
) * 100;

// 夏普比率标准化: < 0 → 0分, 0-1 → 0-50分, 1-2 → 50-80分, > 2 → 80-100分
function normalizeSharpe(sharpe: number): number {
  if (sharpe <= 0) return 0;
  if (sharpe <= 1) return sharpe * 0.5;
  if (sharpe <= 2) return 0.5 + (sharpe - 1) * 0.3;
  return Math.min(0.8 + (sharpe - 2) * 0.1, 1);
}
```

#### 2. 风险控制评分 (Risk Control Score)

```typescript
// 权重: 25%
const riskControlScore = (
  normalizeDrawdown(maxDrawdown) * 0.40 +
  normalizeVolatility(volatility) * 0.35 +
  normalizeVaR(valueAtRisk) * 0.25
) * 100;

// 最大回撤标准化: 0% → 100分, 10% → 80分, 20% → 60分, 30% → 40分, > 50% → 0分
function normalizeDrawdown(dd: number): number {
  if (dd <= 0) return 1;
  if (dd <= 0.1) return 1 - dd * 2;
  if (dd <= 0.3) return 0.8 - (dd - 0.1) * 2;
  if (dd <= 0.5) return 0.4 - (dd - 0.3) * 2;
  return 0;
}
```

#### 3. 策略稳定性评分 (Stability Score)

```typescript
// 权重: 20%
// 收益一致性: 使用收益率标准差的倒数
// 参数敏感度: 参数变动 ±10% 时收益变化程度

const stabilityScore = (
  normalizeConsistency(returnStdDev) * 0.50 +
  normalizeSensitivity(paramSensitivity) * 0.50
) * 100;
```

#### 4. 执行质量评分 (Execution Quality Score)

```typescript
// 权重: 15%
const executionScore = (
  normalizeSlippage(avgSlippage) * 0.40 +
  normalizeFillRate(fillRate) * 0.40 +
  normalizeLatency(avgLatency) * 0.20
) * 100;

// 滑点标准化: 0% → 100分, 0.1% → 80分, 0.5% → 50分, > 1% → 20分
// 成交率标准化: 100% → 100分, 95% → 80分, 90% → 60分, < 80% → 30分
// 延迟标准化: < 100ms → 100分, < 500ms → 80分, < 1s → 60分, > 2s → 30分
```

#### 5. 市场适应性评分 (Market Adaptability Score)

```typescript
// 权重: 10%
// 不同行情表现: 牛市/熊市/震荡市的表现一致性
// 相关性: 与大盘的相关性 (低相关性得分高)

const adaptabilityScore = (
  normalizeMarketPerformance(marketPerformances) * 0.60 +
  normalizeCorrelation(marketCorrelation) * 0.40
) * 100;
```

### 数据库表设计

```sql
-- 策略健康评分历史表
CREATE TABLE strategy_health_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id UUID NOT NULL REFERENCES strategies(id),
  overall_score INTEGER NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
  profitability_score INTEGER NOT NULL,
  risk_control_score INTEGER NOT NULL,
  stability_score INTEGER NOT NULL,
  execution_quality_score INTEGER NOT NULL,
  market_adaptability_score INTEGER NOT NULL,
  raw_metrics JSONB NOT NULL, -- 原始指标数据
  suggestions JSONB, -- 改进建议
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 索引
CREATE INDEX idx_health_scores_strategy ON strategy_health_scores(strategy_id);
CREATE INDEX idx_health_scores_time ON strategy_health_scores(strategy_id, calculated_at DESC);

-- 只保留90天数据的清理策略
CREATE OR REPLACE FUNCTION cleanup_old_health_scores()
RETURNS void AS $$
BEGIN
  DELETE FROM strategy_health_scores
  WHERE calculated_at < NOW() - INTERVAL '90 days';
END;
$$ LANGUAGE plpgsql;
```

### API 响应示例

```json
{
  "strategyId": "stg_abc123",
  "overallScore": 78,
  "trend": "up",
  "trendValue": 3,
  "dimensions": {
    "profitability": {
      "score": 85,
      "weight": 0.30,
      "metrics": {
        "sharpeRatio": 1.82,
        "calmarRatio": 2.41,
        "winRate": 0.68
      }
    },
    "riskControl": {
      "score": 72,
      "weight": 0.25,
      "metrics": {
        "maxDrawdown": 0.152,
        "volatility": 0.18,
        "valueAtRisk": 0.05
      }
    },
    "stability": {
      "score": 80,
      "weight": 0.20,
      "metrics": {
        "returnConsistency": 0.82,
        "paramSensitivity": 0.15
      }
    },
    "executionQuality": {
      "score": 76,
      "weight": 0.15,
      "metrics": {
        "avgSlippage": 0.0012,
        "fillRate": 0.97,
        "avgLatency": 320
      }
    },
    "marketAdaptability": {
      "score": 65,
      "weight": 0.10,
      "metrics": {
        "bullMarketReturn": 0.25,
        "bearMarketReturn": -0.05,
        "sidewaysReturn": 0.08,
        "marketCorrelation": 0.45
      }
    }
  },
  "suggestions": [
    {
      "dimension": "marketAdaptability",
      "priority": "high",
      "title": "市场适应性较弱",
      "description": "建议添加趋势过滤器，仅在上涨趋势中交易",
      "expectedImprovement": "+8 分"
    },
    {
      "dimension": "riskControl",
      "priority": "medium",
      "title": "考虑降低单笔仓位",
      "description": "将单笔仓位从 10% 降至 5% 以控制回撤",
      "expectedImprovement": "+5 分"
    }
  ],
  "updatedAt": "2025-12-30T10:00:00Z"
}
```

### 前端组件路径

| 组件 | 路径 |
|------|------|
| StrategyHealthScore | `frontend/web-app/src/components/strategy/StrategyHealthScore.tsx` |
| HealthScoreRadar | `frontend/web-app/src/components/strategy/HealthScoreRadar.tsx` |
| HealthScoreBreakdown | `frontend/web-app/src/components/strategy/HealthScoreBreakdown.tsx` |
| HealthScoreTrend | `frontend/web-app/src/components/strategy/HealthScoreTrend.tsx` |
| HealthSuggestions | `frontend/web-app/src/components/strategy/HealthSuggestions.tsx` |
| HealthScoreCompare | `frontend/web-app/src/components/strategy/HealthScoreCompare.tsx` |

### 技术栈依赖

- **后端**: Node.js, BullMQ (任务调度), Supabase (数据存储)
- **前端**: React, Recharts (图表), TailwindCSS, Zustand (状态管理)
- **通信**: WebSocket (实时更新), REST API

### UI 设计参考

```
┌─────────────────────────────────────────────────┐
│ 策略健康报告                                     │
│                                                  │
│ 综合评分：78/100  ↑ +3 (vs 上周)                │
│ ████████████████████░░░░░                        │
│                                                  │
│ 维度明细：                                       │
│ ├─ 盈利能力  85 ████████░░  (30%)              │
│ ├─ 风险控制  72 ███████░░░  (25%)              │
│ ├─ 策略稳定性 80 ████████░░ (20%)              │
│ ├─ 执行质量  76 ███████░░░  (15%)              │
│ └─ 市场适应性 65 ██████░░░░ (10%)              │
│                                                  │
│ 改进建议：                                       │
│ ⚠️ 市场适应性较弱，建议添加趋势过滤器            │
│ 💡 考虑降低单笔仓位以控制回撤                    │
└─────────────────────────────────────────────────┘
```

---

## Testing

### 测试文件位置

- 后端: `backend/strategy-service/src/services/health-score/__tests__/`
- 前端: `frontend/web-app/src/components/strategy/__tests__/`

### 测试用例

#### 后端测试

1. **评分计算测试**
   - 各维度评分算法正确性
   - 权重计算正确
   - 边界值测试 (0/100 分场景)
   - 数据缺失时的降级处理

2. **API 测试**
   - 获取健康评分 200 响应
   - 策略不存在 404 响应
   - 手动刷新触发计算

3. **定时任务测试**
   - 每小时任务触发
   - 批量策略计算
   - 失败重试机制

#### 前端测试

1. **组件渲染测试**
   - 正确渲染评分数字和颜色
   - 趋势指示器显示正确
   - 雷达图数据点正确

2. **交互测试**
   - 时间范围切换
   - 策略对比选择
   - 悬停详情显示

3. **集成测试**
   - WebSocket 更新响应
   - 错误状态处理

---

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-30 | 1.0 | 初始 Story 创建，基于 PRD US-4.4.1/US-4.4.2 | PM Sarah |

---

## References

- **PRD 需求**: `/docs/prd/features.md` - Feature 4.4
- **设计参考**: RiverBit Design System
- **依赖 Feature**: Feature 3.2 回测引擎、Feature 4.3 异常监测
