# Delta Terminal 本地开发详细指南

> 完整的本地开发环境配置与工作流程指南

---

## 目录

1. [完整环境配置](#一完整环境配置)
2. [服务启动详解](#二服务启动详解)
3. [数据库配置](#三数据库配置)
4. [调试技巧](#四调试技巧)
5. [测试指南](#五测试指南)
6. [代码规范](#六代码规范)
7. [性能优化](#七性能优化)

---

## 一、完整环境配置

### 1.1 macOS 环境 (推荐)

```bash
# 安装 Homebrew
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# 安装必需工具
brew install node@18
brew install python@3.11
brew install pnpm
brew install poetry
brew install redis
brew install postgresql@15

# 安装 Docker Desktop
brew install --cask docker

# 验证安装
node -v          # >= 18.17.0
pnpm -v          # >= 8.0.0
python3 -v       # >= 3.11
poetry --version # >= 1.7
docker -v        # >= 24.0
```

### 1.2 Linux 环境 (Ubuntu/Debian)

```bash
# 安装 Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 安装 pnpm
npm install -g pnpm

# 安装 Python 3.11
sudo apt-get install -y python3.11 python3.11-venv python3-pip

# 安装 Poetry
curl -sSL https://install.python-poetry.org | python3 -

# 安装 Redis
sudo apt-get install -y redis-server

# 安装 PostgreSQL
sudo apt-get install -y postgresql-15

# 安装 Docker
sudo apt-get install -y docker.io docker-compose
sudo usermod -aG docker $USER
```

### 1.3 Windows 环境 (WSL2)

```powershell
# 1. 启用 WSL2
wsl --install

# 2. 安装 Ubuntu 22.04
wsl --install -d Ubuntu-22.04

# 3. 在 WSL 中按照 Linux 环境配置

# 4. 安装 Docker Desktop for Windows
# 下载: https://www.docker.com/products/docker-desktop/
# 启用 "Use WSL 2 based engine"
```

### 1.4 IDE 配置

#### VS Code 推荐扩展

```json
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "bradlc.vscode-tailwindcss",
    "prisma.prisma",
    "ms-python.python",
    "ms-python.vscode-pylance",
    "charliermarsh.ruff"
  ]
}
```

#### VS Code 设置

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "[python]": {
    "editor.defaultFormatter": "charliermarsh.ruff"
  },
  "typescript.preferences.importModuleSpecifier": "relative",
  "tailwindCSS.experimental.classRegex": [["cn\\(([^)]*)\\)", "(?:'|\"|`)([^']*)(?:'|\"|`)"]]
}
```

---

## 二、服务启动详解

### 2.1 前端开发

```bash
# 启动前端 (带热重载)
pnpm dev --filter=@delta/web-app

# 构建生产版本
pnpm build --filter=@delta/web-app

# 预览生产构建
pnpm start --filter=@delta/web-app

# 类型检查
pnpm type-check --filter=@delta/web-app
```

**常用环境变量** (`frontend/web-app/.env.local`):

```bash
# AI 服务 (必需)
OPENROUTER_API_KEY=sk-or-v1-xxx

# 后端服务地址
NLP_PROCESSOR_URL=http://localhost:8001
BACKTEST_ENGINE_URL=http://localhost:8010

# 调试模式
NEXT_PUBLIC_DEV_MODE=true
LOG_LEVEL=debug
```

### 2.2 后端服务启动

```bash
# 启动所有后端服务
pnpm dev --filter="./backend/*"

# 单独启动服务
pnpm dev --filter=@delta/auth-service      # :3001
pnpm dev --filter=@delta/strategy-service  # :3002
pnpm dev --filter=@delta/ai-orchestrator   # :4010
pnpm dev --filter=@delta/user-service      # :3003
pnpm dev --filter=@delta/api-gateway       # :4000
```

**后端服务环境变量** (`backend/<service>/.env`):

```bash
# 通用配置
PORT=3001
HOST=0.0.0.0
NODE_ENV=development
LOG_LEVEL=debug

# 数据库
DATABASE_URL=postgresql://user:pass@localhost:5432/delta

# Redis
REDIS_URL=redis://localhost:6379

# JWT
JWT_SECRET=your-dev-secret
```

### 2.3 Python 服务启动

```bash
# 方式一: 使用 Poetry (推荐)
cd ai-engine/nlp-processor
poetry install
poetry run uvicorn src.main:app --reload --port 8001

# 方式二: 使用 Makefile
cd ai-engine/nlp-processor
make dev

# 方式三: 直接运行
cd ai-engine/nlp-processor
poetry run python -m src.main
```

**Python 服务列表**:

| 服务               | 目录                                  | 端口 | 启动命令   |
| ------------------ | ------------------------------------- | ---- | ---------- |
| NLP Processor      | `ai-engine/nlp-processor`             | 8001 | `make dev` |
| Strategy Generator | `ai-engine/strategy-generator`        | 8003 | `make dev` |
| Signal Analyzer    | `ai-engine/signal-analyzer`           | 8002 | `make dev` |
| Backtest Engine    | `data-pipeline/backtest-engine`       | 8010 | `make dev` |
| Market Data        | `data-pipeline/market-data-collector` | 8011 | `make dev` |
| Order Executor     | `trading-engine/order-executor`       | 8020 | `make dev` |
| Exchange Connector | `trading-engine/exchange-connector`   | 8021 | `make dev` |
| Risk Manager       | `trading-engine/risk-manager`         | 8022 | `make dev` |

### 2.4 Docker Compose 启动

```bash
# 启动所有基础设施
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down

# 清理数据
docker-compose down -v
```

**docker-compose.yml 基础配置**:

```yaml
version: '3.8'
services:
  redis:
    image: redis:7-alpine
    ports:
      - '6379:6379'

  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_USER: delta
      POSTGRES_PASSWORD: delta_secret
      POSTGRES_DB: delta_terminal
    ports:
      - '5432:5432'
    volumes:
      - postgres_data:/var/lib/postgresql/data

volumes:
  postgres_data:
```

---

## 三、数据库配置

### 3.1 Supabase (推荐)

```bash
# 安装 Supabase CLI
brew install supabase/tap/supabase

# 初始化本地 Supabase
supabase init

# 启动本地实例
supabase start

# 运行迁移
supabase db push

# 打开 Studio
supabase studio
```

### 3.2 本地 PostgreSQL

```bash
# 创建数据库
createdb delta_terminal

# 运行迁移
cd backend/strategy-service
pnpm db:migrate

# 生成 Prisma 客户端
pnpm db:generate
```

### 3.3 Prisma 工作流

```bash
# 查看数据库状态
pnpm prisma studio

# 创建迁移
pnpm prisma migrate dev --name <migration-name>

# 应用迁移
pnpm prisma migrate deploy

# 重置数据库
pnpm prisma migrate reset
```

---

## 四、调试技巧

### 4.1 前端调试

```typescript
// 1. React DevTools
// 安装浏览器扩展: React Developer Tools

// 2. Zustand DevTools
// 已自动集成，打开 Redux DevTools 即可查看

// 3. 网络请求调试
// 使用浏览器 Network 面板

// 4. 添加调试日志
console.log('[Debug]', { state, props })
```

### 4.2 后端调试 (Node.js)

```typescript
// 1. 添加断点
// 在 VS Code 中点击行号左侧添加断点

// 2. 使用 Debug 配置
// .vscode/launch.json
{
  "type": "node",
  "request": "attach",
  "name": "Attach to Backend",
  "port": 9229,
  "restart": true
}

// 3. 启动调试模式
pnpm dev --filter=@delta/ai-orchestrator -- --inspect=9229
```

### 4.3 Python 调试

```python
# 1. 使用 pdb
import pdb; pdb.set_trace()

# 2. 使用 debugpy (VS Code)
# .vscode/launch.json
{
  "name": "Python: FastAPI",
  "type": "python",
  "request": "launch",
  "module": "uvicorn",
  "args": ["src.main:app", "--reload", "--port", "8001"],
  "jinja": true
}

# 3. 结构化日志
from loguru import logger
logger.debug("Debug message", extra={"data": data})
```

### 4.4 API 调试工具

```bash
# 使用 HTTPie
http GET localhost:3001/health
http POST localhost:4010/api/ai/chat message="你好"

# 使用 curl
curl -X GET http://localhost:3001/health
curl -X POST http://localhost:4010/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "你好"}'

# 推荐工具
# - Postman
# - Insomnia
# - Bruno (开源)
```

---

## 五、测试指南

### 5.1 前端测试

```bash
# 单元测试 (Vitest)
pnpm test --filter=@delta/web-app

# 监视模式
pnpm test --filter=@delta/web-app -- --watch

# 覆盖率报告
pnpm test:coverage --filter=@delta/web-app

# E2E 测试 (Playwright)
pnpm test:e2e --filter=@delta/web-app
```

### 5.2 后端测试

```bash
# 单元测试
pnpm test --filter=@delta/ai-orchestrator

# 集成测试
pnpm test:integration --filter=@delta/ai-orchestrator
```

### 5.3 Python 测试

```bash
# 进入服务目录
cd ai-engine/nlp-processor

# 运行所有测试
poetry run pytest

# 运行特定测试
poetry run pytest tests/test_main.py -v

# 覆盖率报告
poetry run pytest --cov=src --cov-report=html
```

### 5.4 测试文件命名规范

```
tests/
├── unit/                    # 单元测试
│   ├── test_utils.py
│   └── test_services.py
├── integration/             # 集成测试
│   └── test_api.py
└── e2e/                     # 端到端测试
    └── test_workflow.py
```

---

## 六、代码规范

### 6.1 TypeScript/JavaScript

```bash
# 代码格式化
pnpm format

# 检查格式
pnpm format:check

# Lint 检查
pnpm lint

# 修复 Lint 问题
pnpm lint --fix

# 类型检查
pnpm type-check
```

### 6.2 Python

```bash
# 格式化 (Black)
poetry run black src/

# Lint 检查 (Ruff)
poetry run ruff check src/

# 类型检查 (MyPy)
poetry run mypy src/

# 一键执行所有检查
make lint
```

### 6.3 Git Hooks (Husky)

项目已配置 Husky，提交前自动执行：

```bash
# pre-commit: 格式化 + Lint
# commit-msg: 检查提交信息格式

# 跳过 hooks (不推荐)
git commit --no-verify -m "message"
```

### 6.4 提交信息规范

```bash
# 格式
<type>(<scope>): <subject>

# 类型
feat:     新功能
fix:      Bug 修复
docs:     文档更新
style:    代码格式 (不影响逻辑)
refactor: 重构 (既不是新功能也不是 Bug 修复)
test:     测试相关
chore:    构建/工具链

# 示例
feat(chat): add streaming response support
fix(backtest): correct profit calculation
docs(readme): update installation guide
```

---

## 七、性能优化

### 7.1 前端优化

```typescript
// 1. 使用 React.memo 避免不必要渲染
export const MyComponent = React.memo(({ data }) => {
  return <div>{data.name}</div>
})

// 2. 使用 useMemo/useCallback
const expensiveValue = useMemo(() => compute(data), [data])
const handler = useCallback(() => doSomething(), [])

// 3. Zustand 选择器优化
// 不好: 订阅整个 store
const store = useStore()

// 好: 只订阅需要的字段
const name = useStore((state) => state.name)

// 4. 动态导入
const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <Skeleton />,
})
```

### 7.2 后端优化

```typescript
// 1. 使用连接池
const redis = new Redis({
  maxRetriesPerRequest: 3,
  retryStrategy: (times) => Math.min(times * 50, 2000),
})

// 2. 缓存策略
const cached = await redis.get(key)
if (cached) return JSON.parse(cached)

const result = await expensiveOperation()
await redis.setex(key, 3600, JSON.stringify(result))

// 3. 请求合并/批处理
const batcher = new DataLoader((keys) => batchFetch(keys))
```

### 7.3 Python 优化

```python
# 1. 使用异步操作
async def fetch_data():
    async with aiohttp.ClientSession() as session:
        async with session.get(url) as response:
            return await response.json()

# 2. 使用缓存
from functools import lru_cache

@lru_cache(maxsize=100)
def expensive_computation(input_data):
    return result

# 3. 使用 Numba 加速计算
from numba import jit

@jit(nopython=True)
def fast_calculation(data):
    return result
```

---

## 进阶话题

- [服务架构图](../architecture/service-map.md)
- [代码导航地图](./code-navigation.md)
- [沙盒技术调研](../analysis/ai-agent-sandbox-research.md)
- [MVP 功能清单](../prd/mvp-core.md)

---

**最后更新**: 2026-01-04 **维护者**: Delta Terminal 开发团队
