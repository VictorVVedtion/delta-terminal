# SPIRIT SSE 快速启动指南

> 5 分钟快速启动 SPIRIT SSE 连接

## 步骤 1: 配置环境变量

### 前端配置

编辑 `frontend/web-app/.env.local`:

```bash
# 添加 SPIRIT SSE 连接地址
NEXT_PUBLIC_SPIRIT_SSE_URL=http://localhost:4003/api/v1/spirit/stream
```

如果文件不存在,从 `.env.example` 复制:

```bash
cd frontend/web-app
cp .env.example .env.local
```

## 步骤 2: 启动后端服务

```bash
cd backend/strategy-service
pnpm dev
```

**验证**:
- 看到日志: `Subscribed to spirit:events Redis channel`
- 看到日志: `Heartbeat timer started`
- 端口 4003 已监听

## 步骤 3: 启动前端应用

```bash
cd frontend/web-app
pnpm dev
```

**验证**:
- 浏览器打开 http://localhost:3000
- 打开浏览器控制台
- 看到日志: `[SpiritProvider] 初始化 SSE 连接`
- 看到日志: `[Spirit SSE] 正在连接...`
- 看到日志: `[Spirit SSE] 已连接`

## 步骤 4: 验证连接

### 方法 1: 查看状态栏

页面底部应显示:
- 🟢 绿色 WiFi 图标
- 状态文本: `Connected`

### 方法 2: 浏览器开发者工具

1. 打开 Network 标签
2. 过滤 `EventStream`
3. 看到 `/api/v1/spirit/stream` 连接
4. 状态: `200 OK`
5. Type: `text/event-stream`

### 方法 3: API 测试

```bash
# 查看连接统计
curl http://localhost:4003/api/v1/spirit/connections
```

**预期输出**:
```json
{
  "total": 1,
  "connections": [
    {
      "id": "abc-123-...",
      "connectedAt": 1704355200000,
      "lastHeartbeat": 1704355230000,
      "uptime": 30000
    }
  ]
}
```

## 步骤 5: 测试心跳

等待 30 秒,在浏览器控制台查看:

```
[Spirit SSE] 收到心跳 {connectionId: "...", timestamp: 1704355230000}
```

## 常见问题

### Q: 连接失败,显示 "OFFLINE"

**检查**:
1. 后端服务是否运行? (`pnpm dev` 在 backend/strategy-service)
2. 端口 4003 是否被占用? (`lsof -i :4003`)
3. 环境变量配置正确? (检查 `.env.local`)

**解决**:
```bash
# 重启后端
cd backend/strategy-service
pnpm dev

# 刷新前端页面
```

### Q: 连接频繁断开重连

**检查**:
1. Redis 是否运行? (`redis-cli ping`)
2. 网络是否稳定?
3. 防火墙是否拦截?

**解决**:
```bash
# 启动 Redis
redis-server

# 检查日志
# 后端: backend/strategy-service 终端
# 前端: 浏览器控制台
```

### Q: 不收到心跳消息

**检查**:
1. 浏览器控制台是否有日志?
2. Network 标签中 SSE 连接是否活跃?

**解决**:
```bash
# 手动触发重连
# 在浏览器控制台执行:
spiritSSEClient.reconnect()
```

## 调试技巧

### 1. 启用详细日志

在 `frontend/web-app/src/lib/spiritSSE.ts` 中:

```typescript
// 将 console.debug 改为 console.log
console.log('[Spirit SSE] 收到心跳', ...)
```

### 2. 监控连接状态

在 React 组件中:

```typescript
import { useSpiritStore, selectConnectionStatus } from '@/store/spiritStore'

function MyComponent() {
  const status = useSpiritStore(selectConnectionStatus)
  console.log('连接状态:', status)
}
```

### 3. 手动测试 SSE 端点

```bash
# 使用 curl
curl -N http://localhost:4003/api/v1/spirit/stream

# 预期输出:
# event: connected
# data: {"connectionId":"...","timestamp":...}
#
# event: heartbeat
# data: {"timestamp":...,"connectionId":"..."}
```

## 下一步

- 📖 阅读完整文档: [SSE_IMPLEMENTATION_SUMMARY.md](./SSE_IMPLEMENTATION_SUMMARY.md)
- 🔧 自定义配置: 修改心跳间隔、重连策略
- 📊 集成监控: 添加 Prometheus 指标
- 🔒 安全加固: 添加 JWT 认证

---

**帮助**: 如有问题,请查看 [故障排除](./SSE_IMPLEMENTATION_SUMMARY.md#测试验证)
