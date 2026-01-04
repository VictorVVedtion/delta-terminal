# Story S76: 策略性能预警系统

## Status

**Done** - 已完成

> **完成时间**: 2026-01-03
> **实现内容**:
> - 后端 performance-monitor.service.ts - 性能衰退检测引擎
> - 后端 performance-alert.ts routes - 预警 API 路由
> - Prisma PerformanceAlert/AlertSensitivityConfig 数据模型
> - 前端 DecayWarningBanner 组件 (已在 S74 一起实现)

---

## Story

**As a** 策略运营用户,
**I want** 在策略性能开始下滑时自动收到预警和诊断报告,
**so that** 我可以在问题恶化前及时发现异常、定位根因并采取优化措施，保护投资收益。

---

## Metadata

| 属性 | 值 |
|------|-----|
| **优先级** | P1 |
| **Epic** | Epic 4: 风险管理系统 |
| **Feature** | Feature 4.5: 策略性能预警系统 |
| **依赖 Story** | S74 (策略健康评分系统) |
| **预估工时** | 5-8 天 |
| **场景映射** | S76 性能衰退预警 |
| **关联 US** | US-4.5.1 (性能衰退检测), US-4.5.2 (自动诊断报告) |

---

## Acceptance Criteria

### AC-1: 性能衰退自动检测

**Given** 用户有一个或多个运行中的策略
**When** 系统每小时执行性能检测任务
**Then** 系统自动识别以下衰退信号：
  - 胜率：连续 7 天低于历史均值 20%
  - 收益率：近 14 天收益 < 回测预期的 50%
  - 夏普比率：从正值转负超过 3 天
  - 最大回撤：超过历史最大回撤
  - 信号频率：异常偏离（过高/过低）

### AC-2: 多维度衰退指标支持

**Given** 系统检测到策略性能异常
**When** 生成预警信息
**Then** 预警包含以下衰退指标分析：
  - 胜率趋势及与历史均值对比
  - 收益率趋势及与回测预期对比
  - 夏普比率变化曲线
  - 最大回撤及触发时间
  - 每项指标的衰退严重程度（轻微/中度/严重）

### AC-3: 预警灵敏度可配置

**Given** 用户进入策略预警设置页面
**When** 配置预警灵敏度
**Then** 支持三档灵敏度选择：
  - **高灵敏度**：更早发现问题，可能有更多误报
    - 胜率下降 10% 即预警
    - 收益低于预期 30% 即预警
  - **中灵敏度**（默认）：平衡准确性和及时性
    - 胜率下降 20% 即预警
    - 收益低于预期 50% 即预警
  - **低灵敏度**：减少打扰，只在明显衰退时预警
    - 胜率下降 35% 即预警
    - 收益低于预期 70% 即预警

### AC-4: 多渠道推送通知

**Given** 系统触发性能预警
**When** 发送预警通知
**Then** 支持以下渠道推送：
  - App 推送通知（默认开启）
  - 邮件通知（可配置）
  - Telegram Bot 推送（需用户绑定）
  - 预警级别决定推送优先级（严重 > 中度 > 轻微）

### AC-5: 自动诊断报告生成

**Given** 系统触发性能预警
**When** 用户查看预警详情
**Then** 显示自动生成的诊断报告，包含：
  - 性能变化摘要（近期 vs 历史）
  - 市场环境变化分析（波动率、趋势变化）
  - 策略参数与最优历史参数对比
  - 具体优化建议列表（带置信度评分）

### AC-6: 一键执行优化建议

**Given** 用户查看诊断报告中的优化建议
**When** 点击「应用建议」按钮
**Then** 系统执行以下操作：
  - 显示优化前后参数对比预览
  - 用户确认后自动更新策略参数
  - 记录参数变更历史（可回滚）
  - 生成优化应用日志

### AC-7: 预警历史记录

**Given** 用户访问策略预警历史页面
**When** 查看历史预警
**Then** 展示：
  - 预警时间线列表
  - 每条预警的级别、类型、处理状态
  - 支持按时间/级别/类型筛选
  - 导出预警报告（CSV/PDF）

---

## Tasks / Subtasks

- [ ] **Task 1: 性能衰退检测引擎** (AC: 1, 2)
  - [ ] 创建 `PerformanceMonitor` 服务类
  - [ ] 实现胜率衰退检测算法（滑动窗口对比）
  - [ ] 实现收益率衰退检测算法（回测预期对比）
  - [ ] 实现夏普比率衰退检测（正负转换检测）
  - [ ] 实现最大回撤突破检测
  - [ ] 实现信号频率异常检测（标准差偏离）
  - [ ] 添加定时任务调度（每小时执行）

- [ ] **Task 2: 预警灵敏度配置系统** (AC: 3)
  - [ ] 创建 `AlertSensitivityConfig` 数据模型
  - [ ] 实现三档灵敏度阈值配置
  - [ ] 创建预警设置 UI 组件 `AlertSettingsPanel.tsx`
  - [ ] 添加策略级别和全局级别配置
  - [ ] 实现配置持久化（Supabase）

- [ ] **Task 3: 多渠道通知服务** (AC: 4)
  - [ ] 创建 `NotificationService` 统一接口
  - [ ] 实现 App 推送通知（Web Push API）
  - [ ] 实现邮件通知（SendGrid/AWS SES）
  - [ ] 实现 Telegram Bot 推送
  - [ ] 添加通知渠道配置 UI
  - [ ] 实现按预警级别的推送策略

- [ ] **Task 4: 自动诊断报告引擎** (AC: 5)
  - [ ] 创建 `DiagnosticReportGenerator` 服务
  - [ ] 实现市场环境变化分析（波动率、趋势）
  - [ ] 实现参数对比分析（当前 vs 历史最优）
  - [ ] 实现优化建议生成算法
  - [ ] 添加 AI 辅助诊断（调用 Claude API）
  - [ ] 创建诊断报告 UI 组件 `DiagnosticReportCard.tsx`

- [ ] **Task 5: 一键优化执行** (AC: 6)
  - [ ] 创建 `OptimizationExecutor` 服务
  - [ ] 实现参数变更预览功能
  - [ ] 实现参数批量更新逻辑
  - [ ] 添加变更历史记录（支持回滚）
  - [ ] 创建优化确认对话框 `OptimizationConfirmDialog.tsx`

- [ ] **Task 6: 预警历史与管理** (AC: 7)
  - [ ] 设计 `performance_alerts` 数据库表
  - [ ] 实现预警记录 CRUD API
  - [ ] 创建预警历史列表页面 `AlertHistoryPage.tsx`
  - [ ] 添加筛选和搜索功能
  - [ ] 实现导出功能（CSV/PDF）

- [ ] **Task 7: 集成与测试**
  - [ ] 集成健康评分系统（S74）
  - [ ] 添加单元测试（检测算法、诊断逻辑）
  - [ ] 添加集成测试（端到端预警流程）
  - [ ] 性能优化（批量策略检测）

---

## Dev Notes

### 数据库设计

**performance_alerts 表**:
```sql
CREATE TABLE performance_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id UUID NOT NULL REFERENCES strategies(id),
  user_id UUID NOT NULL REFERENCES users(id),
  alert_type VARCHAR(50) NOT NULL, -- 'win_rate' | 'return' | 'sharpe' | 'drawdown' | 'signal_freq'
  severity VARCHAR(20) NOT NULL, -- 'low' | 'medium' | 'high' | 'critical'
  status VARCHAR(20) NOT NULL DEFAULT 'pending', -- 'pending' | 'acknowledged' | 'resolved' | 'ignored'
  metrics JSONB NOT NULL, -- 衰退指标详情
  diagnosis JSONB, -- 诊断报告
  created_at TIMESTAMPTZ DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);

CREATE INDEX idx_alerts_strategy ON performance_alerts(strategy_id, created_at DESC);
CREATE INDEX idx_alerts_user ON performance_alerts(user_id, status, created_at DESC);
```

**alert_sensitivity_configs 表**:
```sql
CREATE TABLE alert_sensitivity_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  strategy_id UUID, -- NULL 表示全局配置
  sensitivity VARCHAR(10) NOT NULL DEFAULT 'medium', -- 'low' | 'medium' | 'high'
  channels JSONB NOT NULL DEFAULT '{"app": true, "email": false, "telegram": false}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, strategy_id)
);
```

### 衰退检测算法

```typescript
interface DecayDetectionResult {
  type: 'win_rate' | 'return' | 'sharpe' | 'drawdown' | 'signal_freq';
  detected: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
  currentValue: number;
  historicalValue: number;
  changePercent: number;
  detectedAt: Date;
}

// 灵敏度阈值配置
const SENSITIVITY_THRESHOLDS = {
  high: {
    winRateDecline: 0.10,    // 胜率下降 10%
    returnShortfall: 0.30,   // 收益不足 30%
    sharpeNegativeDays: 2,   // 夏普转负 2 天
    drawdownExceed: 1.0,     // 超过历史最大回撤
  },
  medium: {
    winRateDecline: 0.20,
    returnShortfall: 0.50,
    sharpeNegativeDays: 3,
    drawdownExceed: 1.0,
  },
  low: {
    winRateDecline: 0.35,
    returnShortfall: 0.70,
    sharpeNegativeDays: 5,
    drawdownExceed: 1.2,
  }
};
```

### UI 组件设计

**预警卡片组件**:
```tsx
interface AlertCardProps {
  alert: PerformanceAlert;
  onAcknowledge: () => void;
  onViewDetails: () => void;
  onApplyFix: (suggestion: OptimizationSuggestion) => void;
}
```

**诊断报告模板 UI** (参考 PRD features.md):
```
┌─────────────────────────────────────────────────┐
│ 策略诊断报告                                     │
│ 策略：RSI 超卖反弹 | 生成时间：2024-12-29 10:30  │
│                                                  │
│ 1. 性能变化                                      │
│    近 7 天胜率：42% (历史：58%) ⬇ -27%           │
│    近 7 天收益：-$320 (预期：+$180)              │
│                                                  │
│ 2. 可能原因                                      │
│    ⚠ 市场趋势变化：从震荡转为单边下跌            │
│    ⚠ RSI 参数可能需要调整                        │
│    ℹ 交易对波动率下降 35%                        │
│                                                  │
│ 3. 优化建议                                      │
│    ✓ 调整 RSI 超卖阈值：30 → 25                  │
│    ✓ 添加趋势过滤器（仅在上涨趋势中交易）        │
│    ⏸ 暂停策略直到市场恢复震荡                    │
│                                                  │
│ [应用建议] [查看详情] [忽略]                     │
└─────────────────────────────────────────────────┘
```

### 通知渠道配置

```typescript
interface NotificationChannelConfig {
  app: {
    enabled: boolean;
    minSeverity: 'low' | 'medium' | 'high' | 'critical';
  };
  email: {
    enabled: boolean;
    address: string;
    minSeverity: 'low' | 'medium' | 'high' | 'critical';
  };
  telegram: {
    enabled: boolean;
    chatId: string;
    minSeverity: 'low' | 'medium' | 'high' | 'critical';
  };
}
```

### 依赖服务

| 服务 | 用途 | 文件路径 |
|------|------|----------|
| HealthScoreService | 获取策略健康评分 | `backend/strategy-service/src/services/healthScore.ts` |
| BacktestService | 获取回测预期数据 | `backend/strategy-service/src/services/backtest.ts` |
| NotificationService | 多渠道通知发送 | `backend/notification-service/src/services/notification.ts` |
| StrategyService | 策略参数更新 | `backend/strategy-service/src/services/strategy.ts` |

### 文件路径规划

| 文件 | 路径 |
|------|------|
| 性能监控服务 | `backend/strategy-service/src/services/performanceMonitor.ts` |
| 诊断报告生成器 | `backend/strategy-service/src/services/diagnosticReport.ts` |
| 优化执行器 | `backend/strategy-service/src/services/optimizationExecutor.ts` |
| 预警设置面板 | `frontend/web-app/src/components/alert/AlertSettingsPanel.tsx` |
| 诊断报告卡片 | `frontend/web-app/src/components/alert/DiagnosticReportCard.tsx` |
| 预警历史页面 | `frontend/web-app/src/app/(dashboard)/alerts/page.tsx` |
| 预警类型定义 | `shared/common-types/src/alert.ts` |

---

## Testing

### 测试文件位置
- 后端单元测试: `backend/strategy-service/src/services/__tests__/performanceMonitor.test.ts`
- 前端组件测试: `frontend/web-app/src/components/alert/__tests__/`
- 集成测试: `backend/strategy-service/src/__tests__/alertIntegration.test.ts`

### 测试用例

1. **衰退检测测试**
   - 胜率衰退正确识别
   - 收益率不足正确识别
   - 夏普比率转负正确识别
   - 多条件组合检测
   - 灵敏度阈值正确应用

2. **诊断报告测试**
   - 市场环境分析准确性
   - 参数对比逻辑正确
   - 优化建议生成合理

3. **通知推送测试**
   - App 推送正确触发
   - 邮件格式正确
   - Telegram 消息格式正确
   - 渠道配置正确应用

4. **一键优化测试**
   - 参数预览正确显示
   - 参数更新成功
   - 变更历史记录正确
   - 回滚功能正常

---

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-30 | 1.0 | 初始 Story 创建，基于 PRD Feature 4.5 (US-4.5.1, US-4.5.2) | PO Sarah |

---

## References

- [PRD Feature 4.5: 策略性能预警系统](/docs/prd/features.md#feature-45-策略性能预警系统-p1)
- [S74: 策略健康评分系统](/docs/stories/S74-health-score.story.md) (依赖)
- [S61: 紧急通知渠道](/docs/stories/S61-emergency-notification.story.md) (通知复用)
