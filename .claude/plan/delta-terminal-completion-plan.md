# Delta Terminal 待办任务完成规划

> 生成时间：2026-01-03
> 规划版本：1.0

---

## 一、扫描结果总结

### 1. Draft 状态的 Story（需要完整开发）

| Story ID | 名称 | 优先级 | 预估工时 | 依赖 |
|----------|------|--------|----------|------|
| S74 | 策略健康评分系统 | P1 | 8 SP | Feature 3.2 回测引擎 |
| S76 | 策略性能预警系统 | P1 | 5-8 天 | **S74** (必须先完成) |
| S07 | 多因子策略构建 | P1 | 5-8 天 | Feature 1.1 AI 对话 |
| S58 | 移动端策略审批 | P1 | 13 SP | 移动端基础设施（暂缓） |

### 2. 开发中 Story（已完成）

| Story ID | 名称 | 状态 |
|----------|------|------|
| 8.1 | Hyperliquid 市场数据服务 | ✅ 任务全部完成 |
| 8.2 | 虚拟账户与模拟订单系统 | ✅ 任务全部完成 |

### 3. 🚧 开发中模块待完善

#### backend/ai-orchestrator
- [ ] 多模型负载均衡
- [ ] 配额计费系统（持久化到数据库）
- [ ] 技能市场
- [ ] 上下文窗口优化
- [ ] 模型 fallback 机制
- [ ] JWT 解析完善

#### backend/spirit-service
- [ ] SSE 连接稳定性优化
- [ ] 断线重连机制
- [ ] 多轮对话上下文管理
- [ ] 心跳超时处理
- [ ] 并发连接限制
- [ ] 对接真实 LLM API

---

## 二、执行优先级排序

根据依赖关系和业务价值，按以下顺序执行：

### 阶段 1：核心基础设施完善
1. **完善 spirit-service 模块**（对接真实 LLM API 是 SPIRIT 系统核心）
2. **完善 ai-orchestrator 模块**（配额计费、JWT 解析）

### 阶段 2：策略健康体系（依赖链）
3. **S74 策略健康评分系统**
   - 健康评分计算引擎
   - 五维度评分算法
   - 前端健康评分组件
   - 趋势图与告警

4. **S76 策略性能预警系统**（依赖 S74）
   - 性能衰退检测引擎
   - 多渠道通知服务
   - 自动诊断报告
   - 预警历史管理

### 阶段 3：高级策略功能
5. **S07 多因子策略构建**
   - 条件组合数据模型
   - 条件树可视化组件
   - 冲突检测与预览
   - 因子权重系统

### 阶段 4：暂缓（需要移动端基础设施）
6. S58 移动端策略审批（暂时跳过，需要 React Native 项目）

---

## 三、详细实施计划

### 任务 1：完善 spirit-service 模块

**文件**：`backend/spirit-service/src/services/llm_proxy.ts`

**待完成**：
- 对接真实 LLM API（Claude/GPT）
- SSE 连接稳定性优化
- 断线重连机制
- 心跳超时处理

### 任务 2：完善 ai-orchestrator 模块

**文件**：
- `backend/ai-orchestrator/src/services/quota.ts`
- `backend/ai-orchestrator/src/routes/status.ts`

**待完成**：
- 配额持久化到 Supabase
- JWT 解析完善
- 模型 fallback 机制

### 任务 3：S74 策略健康评分系统

**创建文件**：
```
backend/strategy-service/src/services/health-score/
├── health-score.service.ts     # 评分计算引擎
├── dimensions/
│   ├── profitability.ts        # 盈利能力评分
│   ├── risk-control.ts         # 风险控制评分
│   ├── stability.ts            # 策略稳定性评分
│   ├── execution-quality.ts    # 执行质量评分
│   └── market-adaptability.ts  # 市场适应性评分
└── __tests__/

frontend/web-app/src/components/strategy/
├── StrategyHealthScore.tsx     # 主组件
├── HealthScoreRadar.tsx        # 雷达图
├── HealthScoreBreakdown.tsx    # 明细组件
├── HealthScoreTrend.tsx        # 趋势图
└── HealthSuggestions.tsx       # 建议组件
```

**数据库迁移**：
```sql
CREATE TABLE strategy_health_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  strategy_id UUID NOT NULL REFERENCES strategies(id),
  overall_score INTEGER NOT NULL,
  profitability_score INTEGER NOT NULL,
  risk_control_score INTEGER NOT NULL,
  stability_score INTEGER NOT NULL,
  execution_quality_score INTEGER NOT NULL,
  market_adaptability_score INTEGER NOT NULL,
  raw_metrics JSONB NOT NULL,
  suggestions JSONB,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 任务 4：S76 策略性能预警系统

**创建文件**：
```
backend/strategy-service/src/services/
├── performanceMonitor.ts       # 性能监控服务
├── diagnosticReport.ts         # 诊断报告生成器
└── optimizationExecutor.ts     # 优化执行器

frontend/web-app/src/components/alert/
├── AlertSettingsPanel.tsx      # 预警设置面板
├── DiagnosticReportCard.tsx    # 诊断报告卡片
└── AlertHistoryPage.tsx        # 预警历史页面

shared/common-types/src/alert.ts  # 预警类型定义
```

**数据库迁移**：
```sql
CREATE TABLE performance_alerts (...);
CREATE TABLE alert_sensitivity_configs (...);
```

### 任务 5：S07 多因子策略构建

**创建文件**：
```
shared/common-types/src/multi-factor.ts  # 类型定义

frontend/web-app/src/components/strategy/multi-factor/
├── ConditionTree.tsx           # 条件树可视化
├── ConditionEditor.tsx         # 条件编辑器
├── FactorWeightConfig.tsx      # 权重配置
├── SignalPreview.tsx           # 信号预览
├── ConflictWarning.tsx         # 冲突警告
└── FactorContributionChart.tsx # 贡献度图表

frontend/web-app/src/lib/
├── weightTemplates.ts          # 权重模板
├── conflictDetector.ts         # 冲突检测
└── scoreCalculator.ts          # 评分计算
```

---

## 四、验收标准

每个任务完成后需要满足：

1. ✅ `pnpm build` 编译通过
2. ✅ `pnpm test` 测试通过
3. ✅ `pnpm type-check` 类型检查通过
4. ✅ Story 状态更新为 Done
5. ✅ CLAUDE.md 模块状态更新为 ✅ 已完成

---

## 五、风险与注意事项

1. **S58 移动端审批**：需要 React Native 项目，暂时跳过
2. **S76 依赖 S74**：必须先完成健康评分系统
3. **ai-orchestrator 依赖外部 API**：需要 OPENROUTER_API_KEY 和 ANTHROPIC_API_KEY
4. **spirit-service LLM 对接**：需要确认使用哪个 LLM 提供商

---

## 六、预期成果

完成后：
- 4 个 Draft Story 变为 Done（S58 除外）
- 2 个 🚧 开发中模块变为 ✅ 已完成
- 所有验收检查通过

---

**计划创建者**：AI Assistant
**最后更新**：2026-01-03
