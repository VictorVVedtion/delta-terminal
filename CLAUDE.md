# Delta Terminal AI交易终端

> 无代码AI自动交易平台 - AI驱动的智能交易终端

## 变更记录 (Changelog)

- **2026-01-05T03:45:00** - Spirit System Phase 0: 创建 Spirit.md
  Schema 设计文档、TypeScript 类型定义、数据库迁移
- **2026-01-04T18:30:00** - 架构整合: 修复端口冲突 (api-gateway→4000,
  user-service→3003), 标记 spirit-service 为废弃, 创建服务架构图 (docs/architecture/service-map.md)
- **2025-12-31T04:35:00** - 架构师全面审视: 修复目录命名问题、清理遗留备份、补充 infra/scripts/supabase 文档、重组 docs 目录结构
- **2025-12-31T04:15:00** - 完成模块级 CLAUDE.md 生成,新增 8 个父级/模块索引文件,文档覆盖率提升至 100%
- **2025-12-31T04:10:24** - 项目架构初始化扫描完成,识别12个核心模块,覆盖率95%
- **2025-12-24T01:52:02** - 初始化项目架构文档,定义核心模块与技术栈

---

## 项目愿景

Delta Terminal 是一个创新的AI驱动交易平台,旨在为交易者提供:

- **无代码交易策略创建**: 通过AI对话式界面设计和部署交易策略
- **智能市场分析**: 实时市场数据分析与AI驱动的交易信号
- **自动化执行**: 7x24小时自动执行交易策略
- **风险管理**: 内置风险控制与资金管理机制
- **多交易所支持**: 统一接口连接主流加密货币交易所
- **回测与优化**: 历史数据回测与策略参数优化

---

## 架构总览

Delta Terminal 采用微服务架构,前后端分离设计:

### 技术栈

- **前端**: Next.js 15 (App Router), React 19, TypeScript, TailwindCSS, Shadcn/ui, Turbopack
- **后端**: Node.js (Fastify), Python (FastAPI), TypeScript/Python
- **AI层**: Anthropic Claude, LangChain, A2UI 交互式洞察系统
- **交易引擎**: CCXT (多交易所统一接口), WebSocket实时数据
- **数据库**: Supabase (PostgreSQL), Redis (缓存), TimescaleDB (时序数据)
- **消息队列**: BullMQ/Redis
- **监控**: Prometheus + Grafana
- **容器化**: Docker, Kubernetes

### 核心原则

1. **模块化设计**: 每个模块独立开发、测试、部署
2. **API优先**: 所有服务通过RESTful/GraphQL API通信
3. **事件驱动**: 异步处理交易信号与执行
4. **安全第一**: API密钥加密存储,多重验证机制
5. **可观测性**: 完整的日志、监控、追踪体系

### Spirit System (AI 人格系统)

Spirit 是 Delta Terminal 的 AI 伴侣系统，采用 "Vibe Trading" 理念：

**核心哲学**: "AI Proposer, Human Approver" - 用户不是配置工具，而是与伙伴对话

**关键组件**: | 组件 | 位置 | 说明 | |------|------|------| | Spirit.md |
`shared/common-types/src/spirit-profile.ts` | 人格配置 Schema | | Spirit Core |
`backend/strategy-service/src/services/spirit/` | 决策引擎、对话管理 | | Spirit Widget |
`frontend/web-app/src/components/spirit/` | 全局悬浮 UI (QQ 宠物风格) | | A2UI Controls |
`frontend/web-app/src/components/a2ui/` | 交互式参数控件 | | Memory Tables |
`supabase/migrations/20260105_*.sql` | 持久化存储 | | Vector DB | Qdrant (docker-compose.yml)
| 语义记忆 |

**设计文档**: [docs/design/spirit-profile-schema.md](./docs/design/spirit-profile-schema.md)

---

## 模块结构图

```mermaid
graph TD
    A["Delta Terminal (根)"] --> B["frontend"];
    A --> C["backend"];
    A --> D["ai-engine"];
    A --> E["trading-engine"];
    A --> F["data-pipeline"];
    A --> G["shared"];
    A --> H["supabase"];
    A --> I["docs"];
    A --> J["infra"];
    A --> K["scripts"];

    B --> B1["web-app"];

    C --> C1["api-gateway"];
    C --> C2["auth-service"];
    C --> C3["user-service"];
    C --> C4["strategy-service"];
    C --> C5["ai-orchestrator"];
    C --> C6["spirit-service"];

    D --> D1["nlp-processor"];
    D --> D2["strategy-generator"];
    D --> D3["signal-analyzer"];

    E --> E1["order-executor"];
    E --> E2["risk-manager"];
    E --> E3["exchange-connector"];

    F --> F1["market-data-collector"];
    F --> F2["backtest-engine"];

    G --> G1["common-types"];
    G --> G2["utils"];
    G --> G3["config"];

    H --> H1["functions"];
    H --> H2["migrations"];

    J --> J1["prometheus"];
    J --> J2["grafana"];

    click B1 "./frontend/web-app/CLAUDE.md" "查看 Web 应用模块"
    click C1 "./backend/api-gateway/CLAUDE.md" "查看 API 网关模块"
    click C2 "./backend/auth-service/CLAUDE.md" "查看认证服务模块"
    click C4 "./backend/strategy-service/CLAUDE.md" "查看策略服务模块"
    click D1 "./ai-engine/nlp-processor/CLAUDE.md" "查看 NLP 处理模块"
    click D2 "./ai-engine/strategy-generator/CLAUDE.md" "查看策略生成模块"
    click E1 "./trading-engine/order-executor/CLAUDE.md" "查看订单执行模块"
    click E2 "./trading-engine/risk-manager/CLAUDE.md" "查看风险管理模块"
    click E3 "./trading-engine/exchange-connector/CLAUDE.md" "查看交易所连接器模块"
    click F1 "./data-pipeline/market-data-collector/CLAUDE.md" "查看市场数据采集模块"
    click F2 "./data-pipeline/backtest-engine/CLAUDE.md" "查看回测引擎模块"
```

---

## 模块索引

### 前端模块

| 模块路径           | 职责                             | 技术栈                                      | 入口文件           | 状态      |
| ------------------ | -------------------------------- | ------------------------------------------- | ------------------ | --------- |
| `frontend/web-app` | 主Web应用界面,A2UI交互式洞察系统 | Next.js 15, React 19, TypeScript, Shadcn/ui | `src/app/page.tsx` | ✅ 已完成 |

### 后端服务模块

> 📋 详细服务架构图见: [docs/architecture/service-map.md](./docs/architecture/service-map.md)

| 模块路径                   | 端口 | 职责                         | 技术栈                                    | 状态    |
| -------------------------- | ---- | ---------------------------- | ----------------------------------------- | ------- |
| `backend/auth-service`     | 3001 | 用户认证、JWT管理、OAuth     | Fastify 5, TypeScript, bcrypt, PostgreSQL | ✅ 活跃 |
| `backend/strategy-service` | 3002 | 策略管理 + Spirit 实时 AI    | Fastify 5, Prisma 6, BullMQ, WebSocket    | ✅ 活跃 |
| `backend/ai-orchestrator`  | 4010 | AI服务编排、多模型调度、配额 | Fastify 5, TypeScript                     | ✅ 活跃 |
| `backend/user-service`     | 3003 | 用户资料管理                 | Fastify 4, TypeScript, PostgreSQL         | ⚠️ 闲置 |
| `backend/api-gateway`      | 4000 | API网关、路由、认证、限流    | Fastify 4, TypeScript                     | ⚠️ 闲置 |
| `backend/spirit-service`   | 3010 | ~~SPIRIT实时AI引擎~~         | Fastify 5, WebSocket, SSE                 | ❌ 废弃 |

**状态说明**: ✅ 活跃 = 前端正在使用 | ⚠️ 闲置 = 代码完成但未集成 | ❌ 废弃 = 功能已迁移

### AI引擎模块 (Python)

| 模块路径                       | 端口 | 职责                                    | 技术栈                                  | 状态    |
| ------------------------------ | ---- | --------------------------------------- | --------------------------------------- | ------- |
| `ai-engine/nlp-processor`      | 8001 | NLP处理、意图识别、A2UI InsightData生成 | Python 3.11, FastAPI, LangChain, Claude | ✅ 活跃 |
| `ai-engine/strategy-generator` | 8003 | AI策略生成、模板系统                    | Python 3.11, FastAPI, LangChain         | ⚠️ 闲置 |
| `ai-engine/signal-analyzer`    | 8002 | 交易信号分析、市场洞察                  | Python 3.11, FastAPI, ML                | ⚠️ 闲置 |

### 交易引擎模块 (Python)

| 模块路径                            | 端口 | 职责                     | 技术栈                            | 状态    |
| ----------------------------------- | ---- | ------------------------ | --------------------------------- | ------- |
| `trading-engine/order-executor`     | 8020 | 订单执行、TWAP、冰山单   | Python 3.11, FastAPI, CCXT, Redis | ⚠️ 闲置 |
| `trading-engine/risk-manager`       | 8022 | 风险控制、限额管理、告警 | Python 3.11, FastAPI, Redis       | ⚠️ 闲置 |
| `trading-engine/exchange-connector` | 8021 | 多交易所连接、WebSocket  | Python 3.11, FastAPI, CCXT        | ⚠️ 闲置 |

### 数据管道模块 (Python)

| 模块路径                              | 端口 | 职责                       | 技术栈                                              | 状态    |
| ------------------------------------- | ---- | -------------------------- | --------------------------------------------------- | ------- |
| `data-pipeline/backtest-engine`       | 8010 | 事件驱动回测引擎、性能分析 | Python 3.11, FastAPI, Pandas, NumPy, Numba          | ✅ 活跃 |
| `data-pipeline/market-data-collector` | 8011 | 市场数据采集、存储、订阅   | Python 3.11, FastAPI, WebSocket, Redis, TimescaleDB | ⚠️ 闲置 |

### 共享模块

| 模块路径              | 职责                        | 技术栈          | 入口文件       | 状态      |
| --------------------- | --------------------------- | --------------- | -------------- | --------- |
| `shared/common-types` | 通用TypeScript类型、Zod验证 | TypeScript, Zod | `src/index.ts` | ✅ 已完成 |
| `shared/utils`        | 工具函数库                  | TypeScript      | `src/index.ts` | ✅ 已完成 |
| `shared/config`       | 配置管理                    | TypeScript, Zod | `src/index.ts` | ✅ 已完成 |

### 基础设施模块

| 模块路径              | 职责                    | 技术栈              | 状态      |
| --------------------- | ----------------------- | ------------------- | --------- |
| `supabase/functions`  | Supabase Edge Functions | Deno, TypeScript    | ✅ 已完成 |
| `supabase/migrations` | 数据库迁移脚本          | SQL                 | ✅ 已完成 |
| `infra/`              | 监控与可观测性配置      | Prometheus, Grafana | ✅ 已完成 |
| `scripts/`            | 项目脚本与自动化工具    | Bash, SQL           | ✅ 已完成 |

---

## 运行与开发

### 前置要求

```bash
# Node.js 环境
node >= 18.17.0
pnpm >= 8.0.0

# Python 环境
python >= 3.11
poetry >= 1.7

# 数据库
PostgreSQL >= 15 (Supabase)
Redis >= 7.0

# 消息队列
Redis (BullMQ)
```

### 项目初始化

```bash
# 1. 克隆仓库
git clone <repository-url>
cd delta-terminal

# 2. 安装依赖 (Turborepo + pnpm workspace)
pnpm install

# 3. Python模块依赖
cd ai-engine/nlp-processor && poetry install && cd ../..
cd ai-engine/strategy-generator && poetry install && cd ../..
cd ai-engine/signal-analyzer && poetry install && cd ../..
cd trading-engine/order-executor && poetry install && cd ../..
cd trading-engine/risk-manager && poetry install && cd ../..
cd trading-engine/exchange-connector && poetry install && cd ../..
cd data-pipeline/market-data-collector && poetry install && cd ../..
cd data-pipeline/backtest-engine && poetry install && cd ../..

# 4. 配置环境变量
cp .env.example .env
# 编辑 .env 填入必要配置

# 5. 初始化数据库 (Supabase)
# 通过 Supabase CLI 或 Dashboard 运行迁移

# 6. 启动开发环境
pnpm dev
```

### 开发工作流

```bash
# 启动所有服务
pnpm dev

# 启动特定模块
pnpm dev --filter=@delta/web-app
pnpm dev --filter=@delta/api-gateway
pnpm dev --filter=@delta/strategy-service

# 构建生产版本
pnpm build

# 运行测试
pnpm test

# 代码格式化
pnpm format

# 类型检查
pnpm type-check
```

---

## 测试策略

### 测试层次

1. **单元测试**
   - 工具: Vitest (Node.js), Pytest (Python)
   - 覆盖率目标: >80%
   - 每个模块独立测试

2. **集成测试**
   - API端到端测试
   - 数据库集成测试
   - 交易所模拟测试

3. **E2E测试**
   - 工具: Playwright
   - 关键用户流程覆盖
   - AI对话流程测试

4. **回测测试**
   - 历史数据验证
   - 策略性能评估

### 测试命令

```bash
# 运行所有测试
pnpm test

# 单元测试
pnpm test:unit

# 集成测试
pnpm test:integration

# E2E测试
pnpm test:e2e

# 测试覆盖率报告
pnpm test:coverage
```

---

## 编码规范

### TypeScript/JavaScript

- **代码风格**: ESLint + Prettier
- **类型安全**: 严格模式 `strict: true`
- **命名规范**:
  - 文件名: kebab-case (`user-service.ts`)
  - 类名: PascalCase (`UserService`)
  - 函数/变量: camelCase (`getUserById`)
  - 常量: UPPER_SNAKE_CASE (`MAX_RETRY_COUNT`)

### Python

- **代码风格**: Black + Ruff
- **类型标注**: 使用 Type Hints
- **文档**: 遵循 Google Docstring 规范
- **行长**: 100字符

### Git 提交规范

遵循 Conventional Commits:

```
feat: 新功能
fix: 修复bug
docs: 文档更新
style: 代码格式调整
refactor: 重构
test: 测试相关
chore: 构建/工具链更新
```

### 代码审查

- 所有PR必须通过CI检查
- 至少1人审查批准
- 测试覆盖率不得降低

---

## AI 使用指引

### 推荐工作流

1. **架构设计**
   - 提问: "帮我设计 [模块名] 的API接口"
   - 提问: "分析这个模块的依赖关系和潜在风险"

2. **代码生成**
   - 提问: "生成 [功能] 的实现代码,包括类型定义和测试"
   - 提问: "优化这段代码的性能和可读性"

3. **问题排查**
   - 提问: "分析这个错误日志并提供修复建议"
   - 提问: "为什么交易执行延迟增加?"

4. **文档维护**
   - 提问: "更新模块文档,反映最新的API变更"
   - 提问: "生成这个功能的用户指南"

### 上下文提供建议

与AI对话时,提供以下信息以获得更好的帮助:

- 当前正在工作的模块路径
- 相关的错误日志或堆栈追踪
- 预期行为 vs 实际行为
- 已尝试的解决方案

### 模块引用示例

```
"我正在开发 trading-engine/order-executor 模块,
需要实现币安交易所的限价单下单功能。
请参考 exchange-connector 模块的接口定义。"
```

---

## 核心功能特性

### A2UI 交互式洞察系统

- **InsightCard**: AI生成的交互式策略建议卡片
- **可调参数控件**: Slider, Toggle, ButtonGroup, LogicBuilder
- **用户批准流程**: "AI Proposer, Human Approver"
- **实时预览**: 策略参数调整的实时影响预估

### SPIRIT 实时AI引擎

- **SSE长连接**: 服务器推送事件流
- **流式思考链**: 实时展示AI推理过程
- **上下文感知**: 基于用户偏好和历史的个性化建议
- **多模态输出**: 文本 + 图表 + 交互式控件

### 策略生命周期管理

- **草稿 → 回测 → 模拟 → 实盘**: 完整的部署流程
- **版本控制**: 策略历史版本追踪与回滚
- **性能监控**: 实时盈亏、回撤、胜率追踪
- **风险控制**: 止损、止盈、最大回撤限制

---

## 下一步行动

### 高优先级

1. **完善SPIRIT实时引擎**
   - 优化SSE连接稳定性
   - 增强上下文记忆能力
   - 实现多轮对话管理

2. **A2UI系统优化**
   - 更多参数控件类型
   - 更丰富的证据可视化
   - 更智能的默认值推荐

3. **交易所集成**
   - Binance实盘连接
   - OKX API集成
   - Bybit支持

### 中优先级

4. **风险管理增强**
   - 实时风险监控
   - 熔断机制
   - 紧急停止按钮

5. **回测引擎优化**
   - 参数优化框架
   - 遗传算法优化
   - Walk-forward分析

### 低优先级

6. **移动端应用**
   - React Native / Flutter
   - 移动端审批流程

7. **多语言支持**
   - i18n国际化
   - 多语言文档

---

## 相关资源

- **项目仓库**: https://github.com/your-org/delta-terminal
- **文档站点**: 待创建
- **问题追踪**: GitHub Issues
- **CI/CD**: GitHub Actions (待配置)

---

**最后更新**: 2025-12-31T04:10:24 **维护者**: Delta Terminal 开发团队
