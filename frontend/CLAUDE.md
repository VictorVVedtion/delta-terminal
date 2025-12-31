# Frontend

> [← 返回根目录](../CLAUDE.md)

## 概述

`frontend/` 目录包含 Delta Terminal 的前端应用，基于 Next.js 15 + React 19 构建。

---

## 应用列表

| 应用                           | 端口 | 职责                             | 状态      |
| ------------------------------ | ---- | -------------------------------- | --------- |
| [web-app](./web-app/CLAUDE.md) | 3000 | 主 Web 应用，A2UI 交互式洞察系统 | ✅ 已完成 |

---

## 技术栈

- **框架**: Next.js 15 (App Router)
- **UI 库**: React 19
- **语言**: TypeScript 5.3
- **样式**: TailwindCSS
- **组件库**: Shadcn/ui
- **状态管理**: Zustand
- **构建工具**: Turbopack

---

## 运行方式

```bash
# 开发模式
pnpm dev --filter=@delta/web-app

# 构建
pnpm build --filter=@delta/web-app

# 生产运行
pnpm start --filter=@delta/web-app
```

---

## 核心功能

### A2UI 交互式洞察系统

- **InsightCard**: AI 生成的交互式策略建议卡片
- **可调参数控件**: Slider, Toggle, ButtonGroup, LogicBuilder
- **用户批准流程**: "AI Proposer, Human Approver"
- **实时预览**: 策略参数调整的实时影响预估

### SPIRIT 实时 AI 引擎

- **SSE 长连接**: 服务器推送事件流
- **流式思考链**: 实时展示 AI 推理过程
- **ReasoningNode**: 可视化 AI 决策节点
- **上下文感知**: 基于用户偏好的个性化建议

### 策略管理

- **策略列表**: 策略浏览与筛选
- **策略详情**: 参数配置与回测
- **部署流程**: 草稿 → 回测 → 模拟 → 实盘

---

## 目录结构

```
web-app/
├── src/
│   ├── app/              # Next.js App Router 页面
│   ├── components/       # React 组件
│   │   ├── ui/           # 基础 UI 组件 (Shadcn)
│   │   ├── insight/      # A2UI Insight 组件
│   │   ├── spirit/       # SPIRIT 相关组件
│   │   └── strategy/     # 策略相关组件
│   ├── hooks/            # 自定义 Hooks
│   ├── lib/              # 工具库
│   ├── store/            # Zustand 状态管理
│   └── types/            # TypeScript 类型
├── public/               # 静态资源
└── tests/                # 测试文件
```

---

## 测试

```bash
# 单元测试
pnpm test --filter=@delta/web-app

# E2E 测试 (Playwright)
pnpm test:e2e --filter=@delta/web-app
```

---

**最后更新**: 2025-12-31
