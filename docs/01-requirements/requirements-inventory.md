# Delta Terminal 需求清单 (Requirements Inventory)

> **生成日期**: 2026-01-05 **分析工具**: Product Doc Orchestrator **Phase**: 1 - Requirements
> Collection

---

## 功能需求 (按模块)

### [模块 A] AI 对话系统

| ID      | 需求描述                                  | 来源                                                                  | 优先级 | 状态      |
| ------- | ----------------------------------------- | --------------------------------------------------------------------- | ------ | --------- |
| FR-A001 | 自然语言策略创建 - 支持中英文输入         | `docs/prd/features.md:30-50`                                          | P0     | ✅ 已实现 |
| FR-A002 | AI 理解常见交易术语 (买入/卖出/止损/止盈) | `docs/prd/features.md:43-49`                                          | P0     | ✅ 已实现 |
| FR-A003 | 多轮对话上下文保持 (至少 10 轮)           | `docs/prd/features.md:119-135`                                        | P0     | ✅ 已实现 |
| FR-A004 | 自动生成结构化 JSON 策略配置              | `docs/prd/features.md:68-115`                                         | P0     | ✅ 已实现 |
| FR-A005 | 识别不明确表述并主动澄清                  | `docs/prd/features.md:49`                                             | P0     | ✅ 已实现 |
| FR-A006 | 撤销/重做功能                             | `docs/prd/features.md:134`                                            | P1     | ❌ 未实现 |
| FR-A007 | 对接真实 LLM API (Claude)                 | `backend/spirit-service/src/services/llm_proxy.ts:39`                 | P0     | ✅ 已实现 |
| FR-A008 | LLM 生成消息摘要                          | `backend/strategy-service/src/services/spirit/context-manager.ts:262` | P1     | ⚠️ TODO   |
| FR-A009 | 从认证获取真实用户 ID                     | `frontend/web-app/src/app/api/ai/config/route.ts:176`                 | P0     | ⚠️ TODO   |
| FR-A010 | AI 状态生产环境实现                       | `frontend/web-app/src/app/api/ai/status/route.ts:7`                   | P1     | ⚠️ TODO   |

### [模块 B] 策略管理

| ID      | 需求描述                      | 来源                                                                  | 优先级 | 状态        |
| ------- | ----------------------------- | --------------------------------------------------------------------- | ------ | ----------- |
| FR-B001 | 策略 CRUD 基础操作            | `docs/prd/features.md:819-825`                                        | P0     | ✅ 已实现   |
| FR-B002 | 策略删除 (软删除 + 回收站)    | `docs/prd/features.md:826-860`                                        | P0     | ✅ 已实现   |
| FR-B003 | 策略归档功能                  | `docs/prd/features.md:864-878`                                        | P0     | ✅ 已实现   |
| FR-B004 | 策略版本历史 (保留 50 个版本) | `docs/prd/features.md:882-897`                                        | P0     | ✅ 已实现   |
| FR-B005 | 版本对比功能                  | `docs/prd/features.md:893`                                            | P0     | ✅ 已实现   |
| FR-B006 | 回退到历史版本                | `docs/prd/features.md:894`                                            | P0     | ✅ 已实现   |
| FR-B007 | 创建版本快照                  | `frontend/web-app/src/components/canvas/VersionHistoryCanvas.tsx:274` | P1     | ⚠️ TODO     |
| FR-B008 | 条件单策略 (价格/指标触发)    | `docs/prd/features.md:600-638`                                        | P0     | ✅ 已实现   |
| FR-B009 | 定投 (DCA) 策略               | `docs/prd/features.md:642-674`                                        | P1     | ⚠️ 待实现   |
| FR-B010 | 网格交易策略                  | `docs/prd/features.md:678-715`                                        | P1     | ⚠️ 待实现   |
| FR-B011 | 追踪止损                      | `docs/prd/features.md:1049-1080`                                      | P1     | ⚠️ 待实现   |
| FR-B012 | 多因子策略构建                | `docs/prd/features.md:900-954`                                        | P1     | ⚠️ 部分实现 |
| FR-B013 | 多交易对策略                  | `docs/prd/features.md:957-1012`                                       | P1     | ⚠️ 待实现   |

### [模块 C] 回测引擎

| ID      | 需求描述                            | 来源                                                              | 优先级 | 状态      |
| ------- | ----------------------------------- | ----------------------------------------------------------------- | ------ | --------- |
| FR-C001 | 事件驱动回测框架                    | `data-pipeline/backtest-engine/`                                  | P0     | ✅ 已实现 |
| FR-C002 | 支持多时间粒度 (1m/5m/15m/1h/4h/1d) | `docs/prd/features.md:734`                                        | P0     | ✅ 已实现 |
| FR-C003 | 回测报告生成 (HTML)                 | `data-pipeline/backtest-engine/src/reports/`                      | P0     | ✅ 已实现 |
| FR-C004 | 回测报告导出 (Excel)                | `docs/prd/mvp-core.md:107`                                        | P0     | ✅ 已实现 |
| FR-C005 | PDF 报告生成                        | `data-pipeline/backtest-engine/src/api/endpoints/reports.py:24`   | P2     | ⚠️ TODO   |
| FR-C006 | RSI 策略实现                        | `data-pipeline/backtest-engine/src/api/endpoints/backtest.py:214` | P1     | ⚠️ TODO   |
| FR-C007 | 突破策略实现                        | `data-pipeline/backtest-engine/src/api/endpoints/backtest.py:220` | P1     | ⚠️ TODO   |
| FR-C008 | 实现数据库连接与查询                | `data-pipeline/backtest-engine/src/engine/data_handler.py:214`    | P0     | ⚠️ TODO   |
| FR-C009 | CSV 数据加载                        | `data-pipeline/backtest-engine/src/engine/data_handler.py:220`    | P1     | ⚠️ TODO   |
| FR-C010 | 参数优化 (遗传算法)                 | `docs/prd/features.md:782-798`                                    | P2     | ⚠️ 待实现 |
| FR-C011 | 策略对比功能                        | `docs/prd/features.md:801-816`                                    | P1     | ✅ 已实现 |
| FR-C012 | 从数据库加载完整回测结果            | `frontend/web-app/src/app/api/backtest/history/[id]/route.ts:22`  | P0     | ⚠️ TODO   |
| FR-C013 | 加载历史回测详情                    | `frontend/web-app/src/app/backtest/page.tsx:127`                  | P0     | ⚠️ TODO   |
| FR-C014 | 计算平均持仓时间                    | `frontend/web-app/src/app/api/backtest/run/route.ts:805`          | P1     | ⚠️ TODO   |

### [模块 D] 模拟盘交易

| ID      | 需求描述                   | 来源                                                      | 优先级 | 状态      |
| ------- | -------------------------- | --------------------------------------------------------- | ------ | --------- |
| FR-D001 | 模拟盘账户 (初始 $100,000) | `docs/prd/features.md:466`                                | P0     | ✅ 已实现 |
| FR-D002 | 使用真实市场价格数据       | `docs/prd/features.md:467`                                | P0     | ✅ 已实现 |
| FR-D003 | 模拟盘/实盘切换            | `docs/prd/features.md:485-509`                            | P0     | ✅ 已实现 |
| FR-D004 | AI 对话驱动模拟交易        | `docs/prd/features.md:513-568`                            | P0     | ✅ 已实现 |
| FR-D005 | 永续合约模拟               | `frontend/web-app/src/app/perpetual/`                     | P0     | ✅ 已实现 |
| FR-D006 | 计算最大回撤               | `frontend/web-app/src/store/paperTrading.ts:531`          | P1     | ⚠️ TODO   |
| FR-D007 | 计算 maxDrawdown (永续)    | `frontend/web-app/src/store/perpetualPaperTrading.ts:698` | P1     | ⚠️ TODO   |
| FR-D008 | TP/SL 模态框实现           | `frontend/web-app/src/app/perpetual/page.tsx:40`          | P1     | ⚠️ TODO   |
| FR-D009 | 杠杆调整模态框             | `frontend/web-app/src/app/perpetual/page.tsx:72`          | P1     | ⚠️ TODO   |
| FR-D010 | WebSocket 价格更新         | `frontend/web-app/src/hooks/usePaperTrading.ts:357`       | P0     | ⚠️ TODO   |
| FR-D011 | 加载状态实现               | `frontend/web-app/src/hooks/usePaperTrading.ts:409`       | P1     | ⚠️ TODO   |
| FR-D012 | 错误处理实现               | `frontend/web-app/src/hooks/usePaperTrading.ts:410`       | P1     | ⚠️ TODO   |

### [模块 E] 风险管理

| ID      | 需求描述                          | 来源                                                                          | 优先级 | 状态        |
| ------- | --------------------------------- | ----------------------------------------------------------------------------- | ------ | ----------- |
| FR-E001 | 固定止损止盈                      | `docs/prd/features.md:1029-1046`                                              | P0     | ✅ 已实现   |
| FR-E002 | 仓位限制                          | `docs/prd/features.md:1084-1124`                                              | P0     | ✅ 已实现   |
| FR-E003 | 交易限额                          | `docs/prd/features.md:1128-1143`                                              | P1     | ⚠️ 待实现   |
| FR-E004 | 市场异常监测                      | `docs/prd/features.md:1150-1166`                                              | P1     | ⚠️ 部分实现 |
| FR-E005 | 策略熔断机制                      | `docs/prd/features.md:1169-1203`                                              | P1     | ⚠️ 部分实现 |
| FR-E006 | 策略健康评分 (5 维度)             | `docs/prd/features.md:1206-1260`                                              | P1     | ✅ 已实现   |
| FR-E007 | 性能衰退检测                      | `docs/prd/features.md:1283-1312`                                              | P1     | ✅ 已实现   |
| FR-E008 | 自动诊断报告                      | `docs/prd/features.md:1315-1354`                                              | P1     | ✅ 已实现   |
| FR-E009 | Kill Switch 紧急停止              | `frontend/web-app/src/components/safety/KillSwitch.tsx`                       | P0     | ✅ 已实现   |
| FR-E010 | Kill Switch 调用 API 取消订单     | `frontend/web-app/src/components/KillSwitch.tsx:301`                          | P0     | ⚠️ TODO     |
| FR-E011 | 集成 AgentStore 停止所有 agents   | `frontend/web-app/src/store/safety.ts:150`                                    | P0     | ⚠️ TODO     |
| FR-E012 | 集成 Exchange API 取消所有订单    | `frontend/web-app/src/store/safety.ts:151`                                    | P0     | ⚠️ TODO     |
| FR-E013 | 可选平仓所有持仓                  | `frontend/web-app/src/store/safety.ts:152`                                    | P0     | ⚠️ TODO     |
| FR-E014 | 风险配置更新逻辑                  | `trading-engine/risk-manager/src/api/endpoints/limits.py:129`                 | P1     | ⚠️ TODO     |
| FR-E015 | 集成紧急行动 API                  | `frontend/web-app/src/components/strategy/ChatInterface.tsx:1464`             | P0     | ⚠️ TODO     |
| FR-E016 | 紧急通知升级处理逻辑              | `frontend/web-app/src/components/notification/UrgentNotificationModal.tsx:73` | P1     | ⚠️ TODO     |
| FR-E017 | 从 order store 获取 pendingOrders | `frontend/web-app/src/components/safety/KillSwitch.tsx:260`                   | P0     | ⚠️ TODO     |

### [模块 F] 交易所连接

| ID      | 需求描述                     | 来源                                                                            | 优先级 | 状态            |
| ------- | ---------------------------- | ------------------------------------------------------------------------------- | ------ | --------------- |
| FR-F001 | API 密钥加密存储 (AES-256)   | `docs/prd/requirements.md:163-170`                                              | P0     | ✅ 已实现       |
| FR-F002 | 币安实盘 API 连接            | `docs/prd/mvp-core.md:187-191`                                                  | P0     | ⚠️ 进行中 (30%) |
| FR-F003 | 真实订单执行                 | `data-pipeline/backtest-engine/src/engine/execution.py:196`                     | P0     | ⚠️ TODO         |
| FR-F004 | 实盘执行处理器               | `data-pipeline/backtest-engine/src/engine/execution.py:185`                     | P0     | ⚠️ TODO         |
| FR-F005 | 余额同步 (5秒轮询)           | `docs/prd/mvp-core.md:190`                                                      | P0     | ⚠️ 待实现       |
| FR-F006 | 实盘/模拟切换逻辑            | `docs/prd/mvp-core.md:191`                                                      | P0     | ⚠️ 待实现       |
| FR-F007 | WebSocket 订阅 (Hyperliquid) | `backend/ai-orchestrator/src/services/perp-tracking/hyperliquid-adapter.ts:345` | P1     | ⚠️ TODO         |
| FR-F008 | 多交易所支持 (OKX, Bybit)    | `trading-engine/exchange-connector/`                                            | P1     | ✅ 框架完成     |
| FR-F009 | 智能订单路由                 | `docs/prd/features.md:599-615`                                                  | P2     | ⚠️ 待实现       |
| FR-F010 | 订单提交 API                 | `frontend/web-app/src/components/trading/OrderForm.tsx:52`                      | P0     | ⚠️ TODO         |

### [模块 G] Spirit 人格系统

| ID      | 需求描述                   | 来源                                            | 优先级 | 状态      |
| ------- | -------------------------- | ----------------------------------------------- | ------ | --------- |
| FR-G001 | 创建自定义 Spirit 人格     | `docs/prd/features.md:262-277`                  | P1     | ✅ 已实现 |
| FR-G002 | SpiritOrb 可视化 (4种状态) | `docs/prd/features.md:280-304`                  | P1     | ✅ 已实现 |
| FR-G003 | 无状态上下文恢复           | `docs/prd/features.md:307-322`                  | P1     | ✅ 已实现 |
| FR-G004 | SSE 实时推送               | `backend/strategy-service/src/routes/spirit.ts` | P1     | ✅ 已实现 |
| FR-G005 | 思考过程指示器             | `frontend/web-app/src/components/spirit/`       | P1     | ✅ 已实现 |

### [模块 H] 仪表盘与监控

| ID      | 需求描述                    | 来源                                                          | 优先级 | 状态        |
| ------- | --------------------------- | ------------------------------------------------------------- | ------ | ----------- |
| FR-H001 | 资产总览                    | `docs/prd/features.md:1368-1406`                              | P0     | ✅ 已实现   |
| FR-H002 | 策略状态监控                | `docs/prd/features.md:1409-1425`                              | P0     | ✅ 已实现   |
| FR-H003 | 策略性能分析                | `docs/prd/features.md:1432-1448`                              | P0     | ✅ 已实现   |
| FR-H004 | 交易日志                    | `docs/prd/features.md:1451-1469`                              | P0     | ✅ 已实现   |
| FR-H005 | 交互式 K 线图               | `docs/prd/features.md:1475-1491`                              | P1     | ⚠️ 部分实现 |
| FR-H006 | 接入实时价格 (DeployCanvas) | `frontend/web-app/src/components/canvas/DeployCanvas.tsx:702` | P0     | ⚠️ TODO     |
| FR-H007 | 后端分析 API 实现           | `frontend/web-app/src/hooks/useAnalysis.ts:10`                | P1     | ⚠️ TODO     |
| FR-H008 | WebSocket URL 配置          | `frontend/web-app/src/hooks/useMarginMonitor.ts:149`          | P0     | ⚠️ TODO     |
| FR-H009 | 实际 margin API 调用        | `frontend/web-app/src/hooks/useMarginMonitor.ts:225`          | P0     | ⚠️ TODO     |

### [模块 I] 数据管道

| ID      | 需求描述                   | 来源                                                                         | 优先级 | 状态        |
| ------- | -------------------------- | ---------------------------------------------------------------------------- | ------ | ----------- |
| FR-I001 | 市场数据采集               | `data-pipeline/market-data-collector/`                                       | P0     | ✅ 框架完成 |
| FR-I002 | 停止采集器 (引用计数)      | `data-pipeline/market-data-collector/src/services/data_service.py:159`       | P1     | ⚠️ TODO     |
| FR-I003 | 订阅分页                   | `data-pipeline/market-data-collector/src/api/endpoints/subscriptions.py:122` | P2     | ⚠️ TODO     |
| FR-I004 | 初始化 Redis 连接 (Signal) | `ai-engine/signal-analyzer/src/main.py:34`                                   | P0     | ⚠️ TODO     |
| FR-I005 | 预加载模型/数据            | `ai-engine/signal-analyzer/src/main.py:35`                                   | P1     | ⚠️ TODO     |
| FR-I006 | 批量信号计算               | `ai-engine/signal-analyzer/src/api/endpoints/signals.py:162`                 | P1     | ⚠️ TODO     |
| FR-I007 | Redis 实际连接测试         | `ai-engine/signal-analyzer/src/api/endpoints/health.py:25`                   | P0     | ⚠️ TODO     |

### [模块 J] 通知系统

| ID      | 需求描述                            | 来源                             | 优先级 | 状态        |
| ------- | ----------------------------------- | -------------------------------- | ------ | ----------- |
| FR-J001 | 移动端策略审批                      | `docs/prd/features.md:1522-1561` | P1     | ⚠️ 待实现   |
| FR-J002 | 多渠道告警 (App/短信/邮件/Telegram) | `docs/prd/features.md:1590-1631` | P1     | ⚠️ 部分实现 |
| FR-J003 | 告警聚合与静默                      | `docs/prd/features.md:1619-1631` | P1     | ⚠️ 待实现   |
| FR-J004 | Telegram Bot 集成                   | `docs/prd/features.md:1634-1662` | P2     | ⚠️ 待实现   |

### [模块 K] 用户与认证

| ID      | 需求描述                   | 来源                                               | 优先级 | 状态      |
| ------- | -------------------------- | -------------------------------------------------- | ------ | --------- |
| FR-K001 | 邮箱+密码登录              | `docs/prd/requirements.md:146`                     | P0     | ✅ 已实现 |
| FR-K002 | OAuth2 (Google, Apple)     | `docs/prd/requirements.md:147`                     | P1     | ⚠️ 待实现 |
| FR-K003 | 两步验证 (2FA)             | `docs/prd/requirements.md:151`                     | P1     | ⚠️ 待实现 |
| FR-K004 | 集成审计日志系统           | `backend/user-service/src/utils/encryption.ts:100` | P1     | ⚠️ TODO   |
| FR-K005 | 从 auth store 获取实际用户 | `frontend/web-app/src/store/intervention.ts:102`   | P0     | ⚠️ TODO   |
| FR-K006 | 集成外部错误追踪服务       | `frontend/web-app/src/lib/error-reporter.ts:130`   | P1     | ⚠️ TODO   |

---

## 非功能需求 (NFR)

| ID      | 需求描述                       | 来源                               | 优先级 | 状态          |
| ------- | ------------------------------ | ---------------------------------- | ------ | ------------- |
| NFR-001 | 页面首次加载 < 2s (P95)        | `docs/prd/requirements.md:26`      | MUST   | ⚠️ 待验证     |
| NFR-002 | API 请求 < 200ms (P95)         | `docs/prd/requirements.md:28`      | MUST   | ⚠️ 待验证     |
| NFR-003 | AI 对话响应 < 3s               | `docs/prd/requirements.md:29`      | MUST   | ✅ 已实现     |
| NFR-004 | 订单执行延迟 < 100ms           | `docs/prd/requirements.md:33`      | MUST   | ⚠️ 待实盘验证 |
| NFR-005 | 并发用户 1,000 (MVP)           | `docs/prd/requirements.md:99`      | MUST   | ⚠️ 待测试     |
| NFR-006 | API 密钥加密存储 (AES-256-GCM) | `docs/prd/requirements.md:163`     | MUST   | ✅ 已实现     |
| NFR-007 | HTTPS (TLS 1.3)                | `docs/prd/requirements.md:216`     | MUST   | ✅ 已实现     |
| NFR-008 | Rate Limiting 配置             | `docs/prd/requirements.md:288-291` | MUST   | ✅ 已实现     |
| NFR-009 | 系统可用性 99.5% (标准版)      | `docs/prd/requirements.md:371`     | MUST   | ⚠️ 待测试     |
| NFR-010 | RTO < 1 小时                   | `docs/prd/requirements.md:399`     | MUST   | ⚠️ 待验证     |
| NFR-011 | RPO < 15 分钟                  | `docs/prd/requirements.md:400`     | MUST   | ⚠️ 待验证     |
| NFR-012 | 测试覆盖率 ≥ 80%               | `docs/prd/requirements.md:617`     | MUST   | ⚠️ 待评估     |
| NFR-013 | WCAG 2.1 Level AA              | `docs/prd/requirements.md:719`     | SHOULD | ⚠️ 待评估     |

---

## 安全核心需求 (P0 - MVP 阻塞)

| ID      | 需求描述                                                       | 来源                           | 优先级 | 状态                   |
| ------- | -------------------------------------------------------------- | ------------------------------ | ------ | ---------------------- |
| SEC-001 | Trading Environment Modes (sandbox/paper/live-guard/live-full) | `docs/prd/mvp-core.md:499-503` | P0     | ❌ 未实现              |
| SEC-002 | Docker + gVisor 沙盒部署                                       | `docs/prd/mvp-core.md:504-507` | P0     | ❌ 未实现              |
| SEC-003 | Trade Approval Policy (strict/smart/threshold/autonomous)      | `docs/prd/mvp-core.md:522-526` | P0     | ❌ 未实现              |
| SEC-004 | Kill Switch 熔断集成                                           | `docs/prd/mvp-core.md:527-529` | P0     | ⚠️ UI 完成，API 待集成 |

---

## 待确认项

### 高优先级待确认

| 待确认项                  | 相关模块    | 建议                             |
| ------------------------- | ----------- | -------------------------------- |
| 币安实盘 API 认证流程细节 | 交易所连接  | 需要确认 API 权限配置和测试账户  |
| WebSocket 实时价格源选择  | 模拟盘/实盘 | Hyperliquid vs Binance WebSocket |
| 多交易所连接优先级        | 交易所连接  | OKX vs Bybit 哪个优先            |
| 策略执行延迟 SLA          | 风险管理    | 100ms vs 500ms 阈值              |

### 中优先级待确认

| 待确认项              | 相关模块 | 建议                    |
| --------------------- | -------- | ----------------------- |
| Telegram Bot 功能范围 | 通知系统 | 基础通知 vs 完整交互    |
| 移动端审批 App 技术栈 | 移动端   | React Native vs Flutter |
| 参数优化算法选择      | 回测引擎 | 遗传算法 vs 贝叶斯优化  |
| 历史数据存储期限      | 数据管道 | 5 年 vs 永久            |

### 低优先级待确认

| 待确认项              | 相关模块 | 建议                     |
| --------------------- | -------- | ------------------------ |
| 策略市场功能规划      | 社区功能 | Post-MVP 再定义          |
| TradingView 集成深度  | 仪表盘   | 基础图表 vs 完整集成     |
| AI Agent 沙盒技术选型 | 安全     | E2B vs K8s Agent Sandbox |

---

## 需求统计摘要

### 按模块统计

| 模块        | 总需求数 | 已实现 | 进行中 | TODO   | 待实现 |
| ----------- | -------- | ------ | ------ | ------ | ------ |
| AI 对话系统 | 10       | 7      | 0      | 3      | 0      |
| 策略管理    | 13       | 8      | 0      | 1      | 4      |
| 回测引擎    | 14       | 4      | 0      | 6      | 4      |
| 模拟盘交易  | 12       | 5      | 0      | 6      | 1      |
| 风险管理    | 17       | 9      | 0      | 7      | 1      |
| 交易所连接  | 10       | 2      | 1      | 5      | 2      |
| Spirit 系统 | 5        | 5      | 0      | 0      | 0      |
| 仪表盘      | 9        | 4      | 0      | 4      | 1      |
| 数据管道    | 7        | 1      | 0      | 6      | 0      |
| 通知系统    | 4        | 0      | 0      | 0      | 4      |
| 用户认证    | 6        | 1      | 0      | 3      | 2      |
| **总计**    | **107**  | **46** | **1**  | **41** | **19** |

### 按优先级统计

| 优先级        | 总数 | 已实现 | 未实现 | 完成率 |
| ------------- | ---- | ------ | ------ | ------ |
| P0 (MVP 必须) | 45   | 30     | 15     | 67%    |
| P1 (高优先级) | 48   | 12     | 36     | 25%    |
| P2 (中优先级) | 14   | 4      | 10     | 29%    |

### MVP 关键缺口 (P0 未实现)

1. **SEC-001**: Trading Environment Modes
2. **SEC-002**: Docker + gVisor 沙盒
3. **SEC-003**: Trade Approval Policy
4. **FR-F002**: 币安实盘 API 连接
5. **FR-F003**: 真实订单执行
6. **FR-E010-E017**: Kill Switch 完整集成

---

**文档生成者**: Product Doc Orchestrator **分析时间**: 2026-01-05 03:30 PST
**数据来源**: 代码 TODO/FIXME 扫描 (122 匹配) + PRD 文档分析 + 功能状态检查
