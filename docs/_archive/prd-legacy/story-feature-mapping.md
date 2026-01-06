# Story-Feature 映射表

> 生成日期：2026-01-05  
> 数据源：`docs/prd/features.md`、`docs/stories/*.story.md`

## 映射规则

- **Feature 列表**：从 `docs/prd/features.md` 中的 `### Feature X.Y:` 标题提取
- **Story → Feature**：仅统计 Story 文档 Metadata 表中的主字段 `| **Feature** | Feature X.Y: ... |`
  - `Dependencies` / 依赖中出现的 Feature **不计入覆盖率**（避免把依赖误认为实现）

## 覆盖率统计

- Feature 覆盖：**5 / 23 = 21.7%**
- Story 标注（已填写主 Feature）：**5 / 23 = 21.7%**

### 未标注主 Feature 的 Story（18）

- `docs/stories/1.1.deploy-canvas.story.md`
- `docs/stories/1.2.deploy-api-state.story.md`
- `docs/stories/1.2.hyperliquid-market-data.story.md`
- `docs/stories/1.3.deploy-integration.story.md`
- `docs/stories/2.1.use-backtest-hook.story.md`
- `docs/stories/2.2.backtest-api-store.story.md`
- `docs/stories/2.3.backtest-integration.story.md`
- `docs/stories/3.1.use-monitor-hook.story.md`
- `docs/stories/3.2.monitor-api-store.story.md`
- `docs/stories/3.3.monitor-integration.story.md`
- `docs/stories/4.1.risk-settings-component.story.md`
- `docs/stories/4.2.risk-validation-hook.story.md`
- `docs/stories/4.3.deploy-canvas-integration.story.md`
- `docs/stories/5.1.toast-component.story.md`
- `docs/stories/5.2.notification-center.story.md`
- `docs/stories/5.3.notification-integration.story.md`
- `docs/stories/8.1-hyperliquid-market-data.story.md`
- `docs/stories/8.2-paper-trading-engine.story.md`

## Feature ID → Story IDs

| Feature ID | Priority | Feature                 | Story IDs                                            |
| ---------- | -------- | ----------------------- | ---------------------------------------------------- |
| 1.1        | P0       | 自然语言策略创建        | —                                                    |
| 1.2        | P1       | 策略智能分析与建议      | —                                                    |
| 1.3        | P2       | AI 市场洞察             | —                                                    |
| 1.4        | P1       | Trading Spirit 人格系统 | —                                                    |
| 2.1        | P0       | 交易所账户连接          | —                                                    |
| 2.2        | P0       | 实时账户数据同步        | —                                                    |
| 2.3        | P2       | 智能订单路由            | —                                                    |
| 2.4        | P0       | 模拟盘交易              | —                                                    |
| 3.1        | P0-P2    | 多样化策略类型          | —                                                    |
| 3.2        | P0-P2    | 专业回测引擎            | —                                                    |
| 3.3        | P0       | 策略生命周期管理        | [S12a](../stories/S12a-strategy-lifecycle.story.md)  |
| 3.4        | P1       | 多因子策略构建          | [S07](../stories/S07-multi-factor-strategy.story.md) |
| 3.5        | P1       | 多交易对策略            | —                                                    |
| 4.1        | P0       | 智能止损止盈            | —                                                    |
| 4.2        | P0       | 仓位与资金管理          | —                                                    |
| 4.3        | P1       | 异常监测与熔断          | —                                                    |
| 4.4        | P1       | 策略健康评分系统        | [S74](../stories/S74-strategy-health-score.story.md) |
| 4.5        | P1       | 策略性能预警系统        | [S76](../stories/S76-performance-alert.story.md)     |
| 5.1        | P0       | 总览仪表盘              | —                                                    |
| 5.2        | P0       | 策略详情页              | —                                                    |
| 5.3        | P1       | 高级图表                | —                                                    |
| 6.1        | P1       | 移动端策略审批          | [S58](../stories/S58-mobile-approval.story.md)       |
| 6.2        | P1       | 紧急通知渠道            | —                                                    |
