# Riverbit AI 用户旅程技术规格书

> 版本: 1.0.0 | 更新日期: 2026-01-12 | 颗粒度: L4 (最细)

---

## 目录

1. [概述](#1-概述)
2. [应用初始化流程](#2-应用初始化流程)
3. [页面路由架构](#3-页面路由架构)
4. [布局系统详解](#4-布局系统详解)
5. [AI 聊天完整数据流](#5-ai-聊天完整数据流)
6. [SSE 流式通信协议](#6-sse-流式通信协议)
7. [状态管理架构](#7-状态管理架构)
8. [卡片交互系统](#8-卡片交互系统)
9. [后端 Agent 架构](#9-后端-agent-架构)
10. [API 端点规格](#10-api-端点规格)
11. [类型定义完整清单](#11-类型定义完整清单)
12. [文件路径索引](#12-文件路径索引)

---

## 1. 概述

### 1.1 项目定位

Riverbit AI 是一个 AI 驱动的智能交易终端，采用 **A2UI (AI-to-UI)** 架构模式，通过自然语言对话实现交易策略的创建、回测、部署和监控。

### 1.2 技术栈

| 层级 | 技术 | 版本 |
|------|------|------|
| 前端框架 | Next.js (App Router) | 15.x |
| UI 框架 | React | 19.x |
| 状态管理 | Zustand | 5.x |
| 样式 | TailwindCSS + Shadcn/ui | 3.x |
| 后端框架 | FastAPI | 0.115+ |
| Agent 框架 | DeepAgents + LangGraph | 0.3+ |
| LLM 接入 | OpenRouter / Anthropic | - |
| 数据库 | PostgreSQL + Redis | 15+ / 7+ |

### 1.3 核心架构模式

```
┌─────────────────────────────────────────────────────────────────┐
│                        前端 (Next.js 15)                        │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │  A2UILayout │  │ SSEClient   │  │ useRiverBitChat Hook    │  │
│  │  (布局层)   │  │ (通信层)    │  │ (业务逻辑层)            │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│                           │                                      │
│                    SSE (text/event-stream)                       │
└───────────────────────────┼─────────────────────────────────────┘
                            │
┌───────────────────────────┼─────────────────────────────────────┐
│                     后端 (FastAPI)                               │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │  API Router │  │ MarketAgent │  │ Skills Registry         │  │
│  │  (路由层)   │  │ (Agent层)   │  │ (能力层)                │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
│                           │                                      │
│                    LLM API (OpenRouter)                          │
└───────────────────────────┼─────────────────────────────────────┘
                            │
                    ┌───────┴───────┐
                    │ Claude/GPT-4  │
                    │ DeepSeek 等   │
                    └───────────────┘
```

---

## 2. 应用初始化流程

### 2.1 启动序列

```
浏览器请求 → Next.js Server → RootLayout → Providers → Page
```

### 2.2 RootLayout 初始化

**文件**: `frontend/web-app/src/app/layout.tsx`

```typescript
// 初始化顺序 (由外到内)
<html>
  <body>
    <PageErrorBoundary>           // 1. 全局错误捕获
      <AuthProvider>              // 2. 身份验证上下文
        <ThemeProvider>           // 3. 主题管理 (dark/light)
          <WebSocketProvider>     // 4. WebSocket 连接池
            <OnboardingTour>      // 5. 新手引导
              {children}          // 6. 页面内容
              <Toaster />         // 7. 吐司通知
            </OnboardingTour>
          </WebSocketProvider>
        </ThemeProvider>
      </AuthProvider>
    </PageErrorBoundary>
  </body>
</html>
```

### 2.3 Provider 详细说明

#### 2.3.1 AuthProvider

**文件**: `frontend/web-app/src/components/providers/AuthProvider.tsx`

| 属性 | 类型 | 说明 |
|------|------|------|
| `user` | `User \| null` | 当前用户信息 |
| `token` | `string \| null` | JWT Token |
| `isAuthenticated` | `boolean` | 是否已认证 |
| `login()` | `function` | 登录方法 |
| `logout()` | `function` | 登出方法 |

#### 2.3.2 ThemeProvider

**文件**: `frontend/web-app/src/components/providers/ThemeProvider.tsx`

- 基于 `next-themes` 实现
- 支持 `light` / `dark` / `system`
- 默认值: `dark`
- 持久化: `localStorage.theme`

#### 2.3.3 WebSocketProvider

**文件**: `frontend/web-app/src/components/providers/WebSocketProvider.tsx`

| 功能 | 说明 |
|------|------|
| 连接管理 | 自动重连、心跳检测 |
| 订阅管理 | 频道订阅/取消 |
| 消息分发 | 按类型分发到订阅者 |

---

## 3. 页面路由架构

### 3.1 路由表

| 路由 | 文件 | 组件 | 布局 | 功能 |
|------|------|------|------|------|
| `/` | `app/page.tsx` | `redirect('/chat')` | - | 入口重定向 |
| `/chat` | `app/chat/page.tsx` | `ChatPage` | `A2UILayout` | AI 对话主界面 |
| `/dashboard` | `app/dashboard/page.tsx` | `redirect('/chat')` | - | 重定向到 chat |
| `/trading` | `app/trading/page.tsx` | `TradingPage` | `MainLayout` | 交易界面 |
| `/strategies` | `app/strategies/page.tsx` | `StrategiesPage` | `MainLayout` | 策略列表 |
| `/backtest` | `app/backtest/page.tsx` | `BacktestPage` | `MainLayout` | 回测工具 |
| `/paper-trading` | `app/paper-trading/page.tsx` | `PaperTradingPage` | `MainLayout` | 模拟交易 |
| `/risk` | `app/risk/page.tsx` | `RiskPage` | `MainLayout` | 风险管理 |
| `/settings` | `app/settings/page.tsx` | `SettingsPage` | `MainLayout` | 用户设置 |

### 3.2 API 路由

| 路由 | 方法 | 文件 | 功能 |
|------|------|------|------|
| `/api/ai/chat/stream` | POST | `app/api/ai/chat/stream/route.ts` | AI 聊天 SSE 流 |
| `/api/ai/status` | GET | `app/api/ai/status/route.ts` | AI 服务状态 |
| `/api/ai/config` | GET | `app/api/ai/config/route.ts` | AI 配置信息 |
| `/api/backtest/run` | POST | `app/api/backtest/run/route.ts` | 运行回测 |

---

## 4. 布局系统详解

### 4.1 A2UILayout 结构

**文件**: `frontend/web-app/src/components/layout/A2UILayout.tsx`

```
┌─────────────────────────────────────────────────────────────────────┐
│                           Header (56px)                             │
│  ┌─────────┐  ┌─────────────────────────────────┐  ┌─────────────┐  │
│  │  Logo   │  │     状态指示器 / Kill Switch    │  │  用户头像   │  │
│  └─────────┘  └─────────────────────────────────┘  └─────────────┘  │
├─────────────────────────────────────────────────────────────────────┤
│ ┌───────────┐ ┌─────────────────────────────────┐ ┌───────────────┐ │
│ │           │ │                                 │ │               │ │
│ │  Sidebar  │ │        Main Content             │ │ Canvas Panel  │ │
│ │  (260px)  │ │        (flex-1)                 │ │ (480px,隐藏)  │ │
│ │           │ │                                 │ │               │ │
│ │ • 模式选择│ │  ┌──────────────────────────┐   │ │ • BacktestC   │ │
│ │ • 盈亏仪表│ │  │    ChatInterface         │   │ │ • DeployC     │ │
│ │ • Agent列表│ │  │    (对话界面)            │   │ │ • MonitorC    │ │
│ │ • 风险概览│ │  └──────────────────────────┘   │ │               │ │
│ │ • 历史对话│ │  ┌──────────────────────────┐   │ │               │ │
│ │           │ │  │    InputArea            │   │ │               │ │
│ │           │ │  │    (输入框)              │   │ │               │ │
│ └───────────┘ │  └──────────────────────────┘   │ └───────────────┘ │
├─────────────────────────────────────────────────────────────────────┤
│                    MobileBottomNav (仅移动端, 64px)                  │
└─────────────────────────────────────────────────────────────────────┘
```

### 4.2 组件尺寸规格

| 组件 | 宽度 | 高度 | 断点 |
|------|------|------|------|
| Header | 100% | 56px | - |
| Sidebar | 260px | calc(100vh - 56px) | >= 1024px 显示 |
| Main Content | flex-1 | calc(100vh - 56px) | - |
| Canvas Panel | 480px | calc(100vh - 56px) | 滑出动画 |
| MobileBottomNav | 100% | 64px | < 1024px 显示 |

### 4.3 FunctionalSidebar 组件

**文件**: `frontend/web-app/src/components/layout/FunctionalSidebar.tsx`

```typescript
interface FunctionalSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

// 内部结构
<aside className="w-[260px] border-r">
  {/* 1. 模式选择器 */}
  <ModeSelector mode={mode} onChange={setMode} />

  {/* 2. 盈亏仪表盘 */}
  <PnLDashboard
    totalPnL={portfolioData.totalPnL}
    dailyPnL={portfolioData.dailyPnL}
    winRate={portfolioData.winRate}
  />

  {/* 3. Agent 列表 */}
  <AgentList agents={availableAgents} activeAgent={currentAgent} />

  {/* 4. 风险概览 */}
  <RiskOverview
    exposure={riskData.exposure}
    drawdown={riskData.drawdown}
    margin={riskData.margin}
  />

  {/* 5. 历史对话 */}
  <ConversationHistory
    conversations={chatHistory}
    onSelect={loadConversation}
  />
</aside>
```

---

## 5. AI 聊天完整数据流

### 5.1 流程概览

```
用户输入 → 意图分类 → Hook调用 → SSE请求 → 后端处理 → 流式响应 → UI更新
```

### 5.2 阶段1: 用户输入与意图分类

**文件**: `frontend/web-app/src/components/strategy/ChatInterface.tsx`

#### 5.2.1 输入处理

```typescript
// 行 180-195
const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
  const value = e.target.value;

  // 长度验证
  if (value.length > MAX_MESSAGE_LENGTH) {
    toast.error(`消息长度不能超过 ${MAX_MESSAGE_LENGTH} 字符`);
    return;
  }

  setInputValue(value);

  // 自动调整高度
  if (textareaRef.current) {
    textareaRef.current.style.height = 'auto';
    textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
  }
};
```

#### 5.2.2 意图分类算法

```typescript
// 行 156-178
const classifyIntent = (message: string): 'exploratory' | 'action' => {
  const lowerMessage = message.toLowerCase();

  // 规则1: 否定句检测 (最高优先级)
  const negativePatterns = ['不要', '别', '取消', '停止', '不想'];
  if (negativePatterns.some(p => lowerMessage.includes(p))) {
    return 'exploratory';
  }

  // 规则2: 高优先级探索性词汇
  const exploratoryHighPriority = ['了解', '知道', '学习', '什么是', '如何'];
  if (exploratoryHighPriority.some(p => lowerMessage.includes(p))) {
    return 'exploratory';
  }

  // 规则3: 问号路径
  if (message.trim().endsWith('?') || message.trim().endsWith('？')) {
    return 'exploratory';
  }

  // 规则4: 行动性模式
  const actionPatterns = [
    '创建', '做', '买入', '卖出', '执行', '部署', '启动',
    '开始', '设置', '配置', '修改', '调整', '交易'
  ];
  if (actionPatterns.some(p => lowerMessage.includes(p))) {
    return 'action';
  }

  // 默认: 探索性
  return 'exploratory';
};
```

#### 5.2.3 意图与模式映射

| 意图 | UI 模式 | 处理策略 |
|------|--------|---------|
| `exploratory` | 研究模式 | 提供分析、建议、解释 |
| `action` | 创建模式 | 引导操作、显示卡片 |

### 5.3 阶段2: useRiverBitChat Hook

**文件**: `frontend/web-app/src/hooks/useRiverBitChat.ts`

#### 5.3.1 Hook 接口

```typescript
interface UseRiverBitChatOptions {
  sessionId?: string;           // 会话ID (续期用)
  walletAddress?: string;       // 钱包地址
  model?: string;               // AI 模型名称
  mode?: 'chat' | 'agent';      // 对话模式
  baseUrl?: string;             // API 基础URL
  onStart?: (sessionId: string) => void;
  onToken?: (content: string) => void;
  onStep?: (step: SSEStepEvent) => void;
  onCard?: (card: SSECardEvent) => void;
  onEnd?: (data: SSEEndEvent) => void;
  onError?: (error: SSEErrorEvent) => void;
}

interface UseRiverBitChatReturn {
  // 发送方法
  send: (message: string) => Promise<void>;
  sendAction: (action: ActionPayload) => Promise<void>;

  // 状态
  streamContent: string;        // 当前流内容
  isStreaming: boolean;         // 是否流中
  currentStep: SSEStepEvent | null;
  pendingCard: SSECardEvent | null;
  sessionId: string | null;
  error: string | null;

  // 控制方法
  cancel: () => void;
  clearContent: () => void;
  clearCard: () => void;
  reset: () => void;
}
```

#### 5.3.2 send() 方法实现

```typescript
// 行 85-145
const send = useCallback(async (message: string) => {
  // 1. 清空上一次响应
  setStreamContent('');
  setCurrentStep(null);
  setError(null);

  // 2. 设置流状态
  setIsStreaming(true);

  // 3. 添加用户消息到历史
  const userMessage: ChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    role: 'user',
    content: message,
    timestamp: Date.now(),
  };
  addMessage(userMessage);

  // 4. 构建请求
  const request: ChatStreamRequest = {
    session_id: sessionIdRef.current || undefined,
    input: message,
    wallet_address: options.walletAddress,
    model: options.model || 'anthropic/claude-sonnet-4',
    mode: options.mode || 'chat',
    context: buildContext(),
  };

  // 5. 初始化 SSE 客户端
  if (!clientRef.current) {
    clientRef.current = new SSEClient({
      baseUrl: options.baseUrl || '/api/riverbit',
      onStart: handleStart,
      onToken: handleToken,
      onStep: handleStep,
      onCard: handleCard,
      onEnd: handleEnd,
      onError: handleError,
    });
  }

  // 6. 发起请求
  try {
    await clientRef.current.chat(request);
  } catch (err) {
    handleError({
      code: 'CLIENT_ERROR',
      message: err instanceof Error ? err.message : '请求失败',
    });
  }
}, [options, addMessage, buildContext]);
```

#### 5.3.3 sendAction() 方法实现

```typescript
// 行 198-232
const sendAction = useCallback(async (action: ActionPayload) => {
  // 1. 清空状态
  setStreamContent('');
  setCurrentStep(null);
  setError(null);
  setIsStreaming(true);

  // 2. 清除待处理卡片
  setPendingCard(null);

  // 3. 构建请求 (使用同一会话)
  const request: ChatStreamRequest = {
    session_id: sessionIdRef.current!,  // 必须使用现有会话
    input: action,                       // ActionPayload 对象
    wallet_address: options.walletAddress,
    model: options.model,
    mode: options.mode,
    context: buildContext(),
  };

  // 4. 发送请求
  try {
    await clientRef.current?.chat(request);
  } catch (err) {
    handleError({
      code: 'ACTION_ERROR',
      message: err instanceof Error ? err.message : 'Action 发送失败',
    });
  }
}, [options, buildContext]);
```

### 5.4 阶段3: SSEClient 通信

**文件**: `frontend/web-app/src/lib/sse-client.ts`

#### 5.4.1 类结构

```typescript
class SSEClient {
  private baseUrl: string;
  private controller: AbortController | null = null;
  private callbacks: SSECallbacks;

  constructor(options: SSEClientOptions) {
    this.baseUrl = options.baseUrl;
    this.callbacks = {
      onStart: options.onStart,
      onToken: options.onToken,
      onStep: options.onStep,
      onCard: options.onCard,
      onEnd: options.onEnd,
      onError: options.onError,
    };
  }

  async chat(request: ChatStreamRequest): Promise<void>;
  cancel(): void;
  private processStream(reader: ReadableStreamDefaultReader): Promise<void>;
  private parseSSEMessage(data: string): SSEEvent | null;
}
```

#### 5.4.2 chat() 方法实现

```typescript
// 行 65-115
async chat(request: ChatStreamRequest): Promise<void> {
  // 1. 创建 AbortController
  this.controller = new AbortController();

  // 2. 设置超时 (30秒)
  const timeoutId = setTimeout(() => {
    this.controller?.abort();
  }, 30000);

  try {
    // 3. 发起 POST 请求
    const response = await fetch(`${this.baseUrl}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream',
      },
      body: JSON.stringify(request),
      signal: this.controller.signal,
    });

    // 4. 检查响应
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    // 5. 检查内容类型
    const contentType = response.headers.get('content-type');
    if (!contentType?.includes('text/event-stream')) {
      throw new Error('响应不是 SSE 流');
    }

    // 6. 获取 Reader
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('无法获取响应流');
    }

    // 7. 处理流
    await this.processStream(reader);

  } finally {
    clearTimeout(timeoutId);
    this.controller = null;
  }
}
```

#### 5.4.3 processStream() 方法实现

```typescript
// 行 120-185
private async processStream(reader: ReadableStreamDefaultReader): Promise<void> {
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    // 1. 读取数据块
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    // 2. 解码并追加到缓冲区
    buffer += decoder.decode(value, { stream: true });

    // 3. 按 '\n\n' 分割消息
    const messages = buffer.split('\n\n');
    buffer = messages.pop() || '';  // 保留不完整的消息

    // 4. 处理每条消息
    for (const message of messages) {
      if (!message.trim()) continue;

      // 5. 解析 SSE 格式
      let eventType = 'message';
      let eventData = '';

      for (const line of message.split('\n')) {
        if (line.startsWith('event:')) {
          eventType = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          eventData = line.slice(5).trim();
        }
      }

      // 6. 解析 JSON 数据
      let parsedData: any;
      try {
        parsedData = JSON.parse(eventData);
      } catch {
        parsedData = { content: eventData };
      }

      // 7. 分发事件
      switch (eventType) {
        case 'start':
          this.callbacks.onStart?.(parsedData.session_id);
          break;
        case 'token':
          this.callbacks.onToken?.(parsedData.content);
          break;
        case 'step':
          this.callbacks.onStep?.(parsedData);
          break;
        case 'card':
          this.callbacks.onCard?.(parsedData);
          break;
        case 'end':
          this.callbacks.onEnd?.(parsedData);
          break;
        case 'error':
          this.callbacks.onError?.(parsedData);
          break;
      }
    }
  }
}
```

### 5.5 阶段4: 前端 API 路由处理

**文件**: `frontend/web-app/src/app/api/ai/chat/stream/route.ts`

#### 5.5.1 路由处理流程

```typescript
export async function POST(request: Request) {
  // 1. 解析请求体
  const body: ChatStreamRequest = await request.json();

  // 2. 模式选择
  const orchestratorUrl = process.env.AI_ORCHESTRATOR_URL;

  if (orchestratorUrl) {
    // 模式1: 后端编排
    return await proxyToOrchestrator(orchestratorUrl, body, request);
  } else {
    // 模式2: OpenRouter 直接调用
    return await directOpenRouterCall(body);
  }
}
```

#### 5.5.2 后端编排模式

```typescript
// 行 45-95
async function proxyToOrchestrator(
  orchestratorUrl: string,
  body: ChatStreamRequest,
  request: Request
): Promise<Response> {
  try {
    // 1. 转发请求到后端
    const response = await fetch(`${orchestratorUrl}/api/ai/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': request.headers.get('Authorization') || '',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    // 2. 检查响应
    if (!response.ok) {
      throw new Error(`Orchestrator error: ${response.status}`);
    }

    // 3. 直接转发 SSE 响应
    return new Response(response.body, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      },
    });

  } catch (error) {
    // 4. 降级到 OpenRouter
    console.warn('Orchestrator failed, falling back to OpenRouter:', error);
    return await directOpenRouterCall(body);
  }
}
```

#### 5.5.3 OpenRouter 直接调用模式

```typescript
// 行 100-250
async function directOpenRouterCall(body: ChatStreamRequest): Promise<Response> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const apiUrl = process.env.OPENROUTER_API_URL || 'https://openrouter.ai/api/v1';

  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'OpenRouter API Key not configured' }),
      { status: 500 }
    );
  }

  // 1. 构建 OpenRouter 请求
  const openRouterRequest = {
    model: body.model || 'anthropic/claude-sonnet-4',
    messages: buildMessages(body),
    stream: true,
    temperature: 0.7,
    max_tokens: 4096,
  };

  // 2. 创建可读流
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const thinkingExtractor = new ThinkingStepExtractor();

      try {
        // 3. 调用 OpenRouter
        const response = await fetch(`${apiUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
            'HTTP-Referer': process.env.NEXT_PUBLIC_APP_URL || '',
            'X-Title': 'Riverbit AI',
          },
          body: JSON.stringify(openRouterRequest),
        });

        // 4. 发送 start 事件
        const sessionId = `sess_${Date.now()}`;
        controller.enqueue(encoder.encode(
          `event: start\ndata: ${JSON.stringify({ session_id: sessionId })}\n\n`
        ));

        // 5. 处理流式响应
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();

        while (true) {
          const { done, value } = await reader!.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              const data = line.slice(6);
              if (data === '[DONE]') continue;

              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;

                if (content) {
                  // 发送 token 事件
                  controller.enqueue(encoder.encode(
                    `event: token\ndata: ${JSON.stringify({ content })}\n\n`
                  ));

                  // 提取思考步骤
                  const step = thinkingExtractor.processChunk(content);
                  if (step) {
                    controller.enqueue(encoder.encode(
                      `event: step\ndata: ${JSON.stringify(step)}\n\n`
                    ));
                  }
                }
              } catch {}
            }
          }
        }

        // 6. 发送 end 事件
        controller.enqueue(encoder.encode(
          `event: end\ndata: ${JSON.stringify({ message: '完成', is_complete: true })}\n\n`
        ));

      } catch (error) {
        // 7. 发送 error 事件
        controller.enqueue(encoder.encode(
          `event: error\ndata: ${JSON.stringify({
            code: 'OPENROUTER_ERROR',
            message: error instanceof Error ? error.message : '未知错误'
          })}\n\n`
        ));
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

#### 5.5.4 思考步骤提取器

```typescript
// 行 133-200
class ThinkingStepExtractor {
  private currentStep = 0;
  private buffer = '';
  private charCount = 0;

  // 5个步骤阶段
  private readonly stepPatterns = [
    { pattern: /理解|分析问题|需求/, title: '理解问题' },
    { pattern: /数据|市场|行情|价格/, title: '分析数据' },
    { pattern: /方案|策略|计划|设计/, title: '设计方案' },
    { pattern: /风险|评估|考虑/, title: '评估风险' },
    { pattern: /结论|建议|总结|推荐/, title: '生成结论' },
  ];

  processChunk(content: string): ThinkingStep | null {
    this.buffer += content;
    this.charCount += content.length;

    // 检测段落分隔
    if (content.includes('\n\n') || this.charCount >= 350) {
      const step = this.detectStep();
      this.buffer = '';
      this.charCount = 0;
      return step;
    }

    return null;
  }

  private detectStep(): ThinkingStep | null {
    // 基于模式匹配识别阶段
    for (let i = this.currentStep; i < this.stepPatterns.length; i++) {
      if (this.stepPatterns[i].pattern.test(this.buffer)) {
        this.currentStep = i + 1;
        return {
          step: i + 1,
          title: this.stepPatterns[i].title,
          content: this.buffer.slice(0, 100) + '...',
          status: 'completed',
        };
      }
    }

    // 强制分段
    if (this.currentStep < 5) {
      this.currentStep++;
      return {
        step: this.currentStep,
        title: this.stepPatterns[this.currentStep - 1]?.title || '处理中',
        content: this.buffer.slice(0, 100) + '...',
        status: 'processing',
      };
    }

    return null;
  }

  finalize(): ThinkingStep | null {
    if (this.buffer.length > 0 && this.currentStep < 5) {
      return {
        step: 5,
        title: '生成结论',
        content: this.buffer.slice(0, 100) + '...',
        status: 'completed',
      };
    }
    return null;
  }
}
```

---

## 6. SSE 流式通信协议

### 6.1 协议规格

| 属性 | 值 |
|------|-----|
| 协议 | Server-Sent Events (SSE) |
| Content-Type | `text/event-stream` |
| 编码 | UTF-8 |
| 消息分隔符 | `\n\n` |
| 字段分隔符 | `\n` |

### 6.2 事件类型定义

#### 6.2.1 start 事件

```
event: start
data: {"session_id": "sess_1736654321_abc123"}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `session_id` | `string` | 会话唯一标识，用于续期 |

#### 6.2.2 token 事件

```
event: token
data: {"content": "根据当前市场情况，"}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `content` | `string` | 文本块内容 |

#### 6.2.3 step 事件

```
event: step
data: {"step": 2, "title": "分析数据", "content": "正在分析BTC...", "status": "processing"}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `step` | `number` | 步骤序号 (1-5) |
| `title` | `string` | 步骤标题 |
| `content` | `string` | 步骤内容摘要 |
| `status` | `'processing' \| 'completed'` | 步骤状态 |

#### 6.2.4 card 事件

```
event: card
data: {
  "scenario": "STRATEGY_TYPE",
  "data": {
    "options": [
      {"id": "grid", "name": "网格交易", "description": "..."},
      {"id": "dca", "name": "定投策略", "description": "..."}
    ],
    "recommended": "grid"
  }
}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `scenario` | `CardScenario` | 卡片类型 |
| `data` | `object` | 卡片数据 (根据 scenario 变化) |

#### 6.2.5 end 事件

```
event: end
data: {"message": "完成", "is_complete": true, "usage": {"tokens": 1234}}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `message` | `string` | 结束消息 |
| `is_complete` | `boolean` | 是否正常完成 |
| `usage` | `object` | Token 使用统计 (可选) |

#### 6.2.6 error 事件

```
event: error
data: {"code": "RATE_LIMIT", "message": "请求过于频繁"}
```

| 字段 | 类型 | 说明 |
|------|------|------|
| `code` | `string` | 错误代码 |
| `message` | `string` | 错误描述 |

### 6.3 事件序列示例

```
event: start
data: {"session_id": "sess_1736654321_abc"}

event: token
data: {"content": "让我"}

event: token
data: {"content": "分析一下"}

event: token
data: {"content": "当前"}

event: step
data: {"step": 1, "title": "理解问题", "content": "用户想了解...", "status": "completed"}

event: token
data: {"content": "BTC"}

event: token
data: {"content": "的市场情况"}

event: step
data: {"step": 2, "title": "分析数据", "content": "BTC当前价格...", "status": "processing"}

event: card
data: {"scenario": "STRATEGY_TYPE", "data": {"options": [...]}}

event: end
data: {"message": "完成", "is_complete": true}
```

---

## 7. 状态管理架构

### 7.1 Store 结构

**文件**: `frontend/web-app/src/store/riverbit.ts`

```typescript
interface RiverBitState {
  // ======== 会话管理 ========
  currentSessionId: string | null;

  // ======== 流状态 ========
  isStreaming: boolean;
  streamContent: string;
  currentStep: SSEStepEvent | null;
  pendingCard: SSECardEvent | null;

  // ======== 历史 ========
  chatHistory: ChatMessage[];
  receivedCards: SSECardEvent[];

  // ======== 错误 ========
  error: string | null;
}

interface RiverBitActions {
  // 会话
  setSessionId: (id: string | null) => void;

  // 流状态
  setStreaming: (isStreaming: boolean) => void;
  setStreamContent: (content: string) => void;
  appendContent: (content: string) => void;
  setStep: (step: SSEStepEvent | null) => void;
  setCard: (card: SSECardEvent | null) => void;

  // 历史
  addMessage: (message: ChatMessage) => void;
  addCard: (card: SSECardEvent) => void;
  clearHistory: () => void;

  // 提交
  commitStreamContent: () => void;

  // 重置
  reset: () => void;
}
```

### 7.2 持久化配置

```typescript
// 行 85-120
export const useRiverBitStore = create<RiverBitState & RiverBitActions>()(
  persist(
    devtools(
      (set, get) => ({
        // ... 状态和方法实现
      }),
      { name: 'riverbit-store' }
    ),
    {
      name: 'riverbit-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // 仅持久化以下字段
        currentSessionId: state.currentSessionId,
        chatHistory: state.chatHistory,
        receivedCards: state.receivedCards,
      }),
    }
  )
);
```

### 7.3 状态持久化规则

| 字段 | 持久化 | 存储位置 |
|------|--------|---------|
| `currentSessionId` | ✅ | localStorage |
| `chatHistory` | ✅ | localStorage |
| `receivedCards` | ✅ | localStorage |
| `isStreaming` | ❌ | 内存 |
| `streamContent` | ❌ | 内存 |
| `currentStep` | ❌ | 内存 |
| `pendingCard` | ❌ | 内存 |
| `error` | ❌ | 内存 |

### 7.4 关键方法实现

#### 7.4.1 commitStreamContent

```typescript
// 将流内容提交为消息
commitStreamContent: () => {
  const { streamContent, pendingCard } = get();

  if (!streamContent && !pendingCard) return;

  const message: ChatMessage = {
    id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    role: 'assistant',
    content: streamContent,
    timestamp: Date.now(),
    card: pendingCard || undefined,
  };

  set((state) => ({
    chatHistory: [...state.chatHistory, message],
    streamContent: '',
    pendingCard: null,
    isStreaming: false,
  }));

  if (pendingCard) {
    set((state) => ({
      receivedCards: [...state.receivedCards, pendingCard],
    }));
  }
};
```

---

## 8. 卡片交互系统

### 8.1 卡片类型枚举

```typescript
type CardScenario =
  | 'STRATEGY_TYPE'       // 策略类型选择
  | 'STRATEGY_CONFIG'     // 策略参数配置
  | 'QUICK_TRADE'         // 快速交易
  | 'EXECUTION_RESULT'    // 执行结果
  | 'CLARIFICATION'       // 澄清问题
  | 'MARKET_INSIGHT'      // 市场洞察
  | 'RISK_ALERT'          // 风险警告
  | 'CONFIRMATION'        // 操作确认
```

### 8.2 各卡片数据结构

#### 8.2.1 STRATEGY_TYPE

```typescript
interface StrategyTypeCardData {
  options: StrategyTypeOption[];
  recommended?: string;
  context?: {
    market_condition: string;
    user_preference?: string;
  };
}

interface StrategyTypeOption {
  id: string;           // 'grid' | 'dca' | 'momentum' | 'arbitrage'
  name: string;         // 显示名称
  description: string;  // 策略说明
  icon?: string;        // 图标
  tags?: string[];      // 标签: '低风险', '高频'
  performance?: {
    avgReturn: string;
    maxDrawdown: string;
    sharpeRatio: number;
  };
}
```

#### 8.2.2 STRATEGY_CONFIG

```typescript
interface StrategyConfigCardData {
  strategy_type: string;
  parameters: StrategyParameter[];
  preview?: {
    estimated_trades: number;
    estimated_profit: string;
    risk_level: 'low' | 'medium' | 'high';
  };
}

interface StrategyParameter {
  key: string;
  label: string;
  type: 'number' | 'string' | 'select' | 'range' | 'toggle';
  value: any;
  min?: number;
  max?: number;
  step?: number;
  options?: { label: string; value: any }[];
  tooltip?: string;
  required?: boolean;
}
```

#### 8.2.3 QUICK_TRADE

```typescript
interface QuickTradeCardData {
  symbol: string;
  side: 'buy' | 'sell';
  order_type: 'market' | 'limit';
  quantity: number;
  price?: number;
  take_profit?: number;
  stop_loss?: number;
  leverage?: number;
  estimated_cost: string;
  estimated_fee: string;
}
```

#### 8.2.4 EXECUTION_RESULT

```typescript
interface ExecutionResultCardData {
  status: 'success' | 'failed' | 'partial';
  strategy_id?: string;
  order_ids?: string[];
  summary: {
    action: string;
    result: string;
    timestamp: number;
  };
  details?: {
    filled_quantity?: number;
    average_price?: number;
    total_cost?: number;
    fees?: number;
  };
  next_steps?: string[];
}
```

#### 8.2.5 CLARIFICATION

```typescript
interface ClarificationCardData {
  question: string;
  options?: ClarificationOption[];
  allow_free_input?: boolean;
  placeholder?: string;
  context?: string;
}

interface ClarificationOption {
  id: string;
  label: string;
  value: any;
}
```

### 8.3 卡片组件映射

**文件**: `frontend/web-app/src/components/insight/InsightCard.tsx`

```typescript
const CARD_COMPONENT_MAP: Record<CardScenario, React.ComponentType<any>> = {
  STRATEGY_TYPE: StrategyTypeCard,
  STRATEGY_CONFIG: StrategyConfigCard,
  QUICK_TRADE: QuickTradeCard,
  EXECUTION_RESULT: ExecutionResultCard,
  CLARIFICATION: ClarificationCard,
  MARKET_INSIGHT: MarketInsightCard,
  RISK_ALERT: RiskAlertCard,
  CONFIRMATION: ConfirmationCard,
};

export function InsightCard({ card, onAction }: InsightCardProps) {
  const CardComponent = CARD_COMPONENT_MAP[card.scenario];

  if (!CardComponent) {
    console.warn(`Unknown card scenario: ${card.scenario}`);
    return null;
  }

  return (
    <CardComponent
      data={card.data}
      onAction={onAction}
    />
  );
}
```

### 8.4 Action 交互流程

#### 8.4.1 ActionPayload 结构

```typescript
interface ActionPayload {
  action: ActionType;
  payload: Record<string, any>;
  card_id?: string;
  timestamp?: number;
}

type ActionType =
  | 'select'    // 选择选项
  | 'confirm'   // 确认操作
  | 'cancel'    // 取消操作
  | 'modify'    // 修改参数
  | 'submit'    // 提交表单
```

#### 8.4.2 卡片交互示例

```typescript
// StrategyTypeCard 内部
const handleSelectStrategy = (option: StrategyTypeOption) => {
  const action: ActionPayload = {
    action: 'select',
    payload: {
      strategy_type: option.id,
      strategy_name: option.name,
    },
    timestamp: Date.now(),
  };

  onAction(action);
};

// StrategyConfigCard 内部
const handleConfirmConfig = () => {
  const action: ActionPayload = {
    action: 'confirm',
    payload: {
      strategy_type: strategyType,
      parameters: Object.fromEntries(
        parameters.map(p => [p.key, p.value])
      ),
    },
    timestamp: Date.now(),
  };

  onAction(action);
};
```

---

## 9. 后端 Agent 架构

### 9.1 架构概览

```
┌─────────────────────────────────────────────────────────────────┐
│                     FastAPI Application                          │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                    API Router                            │    │
│  │  /api/agent/trading/stream  →  MarketUseCase            │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   MarketUseCase                          │    │
│  │  - 会话管理                                              │    │
│  │  - 并发控制                                              │    │
│  │  - 流程编排                                              │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                 MarketAgentRunner                        │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │ ActionHandler│  │ EventHandler│  │ TaskManager     │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │
│  │  ┌─────────────┐  ┌─────────────────────────────────┐   │    │
│  │  │ CardBuilder │  │ MarketAgent (DeepAgent)         │   │    │
│  │  └─────────────┘  └─────────────────────────────────┘   │    │
│  └─────────────────────────────────────────────────────────┘    │
│                              │                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │                   Skills Registry                        │    │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐  │    │
│  │  │MarketDataSkill│ │RiskCalcSkill│ │CardBuilderSkill │  │    │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘  │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### 9.2 核心文件结构

```
app/
├── agent_core/
│   ├── base.py           # BaseAgent 抽象基类
│   ├── types.py          # AgentConfig, SubAgentConfig
│   ├── llm.py            # LLM 客户端配置
│   ├── session.py        # 会话管理
│   ├── streaming.py      # SSE 流式处理
│   ├── response_parser.py # 响应解析
│   ├── callbacks.py      # 回调处理
│   ├── flow_logger.py    # 流程日志
│   └── token_tracker.py  # Token 追踪
├── agents/
│   └── market/
│       ├── agent.py      # MarketAgent 定义
│       ├── runner.py     # MarketAgentRunner 执行器
│       ├── usecase.py    # MarketUseCase 业务编排
│       ├── action_handler.py
│       ├── event_handler.py
│       ├── task_manager.py
│       ├── cards.py      # 卡片目录
│       └── prompts/      # 提示词模板
├── skills/
│   ├── base.py           # BaseSkill 抽象基类
│   ├── registry.py       # SkillRegistry
│   ├── market/
│   │   └── skill.py      # MarketDataSkill
│   ├── risk/
│   │   └── skill.py      # RiskCalcSkill
│   └── card/
│       └── skill.py      # CardBuilderSkill
└── api/
    └── agent/
        └── trading.py    # 交易 API 端点
```

### 9.3 BaseAgent 抽象基类

**文件**: `app/agent_core/base.py`

```python
from abc import ABC, abstractmethod
from typing import Any, Callable, List

class BaseAgent(ABC):
    """Agent 抽象基类"""

    name: str = ""
    description: str = ""

    @abstractmethod
    def get_system_prompt(self, **context: Any) -> str:
        """获取系统提示词"""
        pass

    @abstractmethod
    def get_tools(self) -> List[Callable]:
        """获取可用工具列表"""
        pass

    def get_subagents(self) -> List['SubAgentConfig']:
        """获取子 Agent 配置 (可选)"""
        return []

    def create(self, **context: Any) -> Any:
        """创建 DeepAgent 实例"""
        from deepagents import create_deep_agent
        from app.agent_core.llm import get_llm_client

        return create_deep_agent(
            name=self.name,
            llm=get_llm_client(),
            system_prompt=self.get_system_prompt(**context),
            tools=self.get_tools(),
            subagents=self.get_subagents(),
        )
```

### 9.4 BaseSkill 抽象基类

**文件**: `app/skills/base.py`

```python
from abc import ABC, abstractmethod
from typing import Any, Callable, List

class BaseSkill(ABC):
    """Skill 抽象基类"""

    name: str = ""
    description: str = ""

    @abstractmethod
    def get_tools(self) -> List[Callable]:
        """获取技能提供的工具列表"""
        pass


class SkillWithDependencies(BaseSkill):
    """带依赖注入的 Skill 基类"""

    def __init__(self, **dependencies: Any):
        self.dependencies = dependencies

    def get_dependency(self, name: str) -> Any:
        return self.dependencies.get(name)
```

### 9.5 SkillRegistry 注册表

**文件**: `app/skills/registry.py`

```python
from typing import Dict, Type, Any
from functools import wraps

class SkillRegistry:
    """Skill 注册表"""

    _skills: Dict[str, Type['BaseSkill']] = {}
    _instances: Dict[str, 'BaseSkill'] = {}

    @classmethod
    def register(cls, name: str):
        """注册装饰器"""
        def decorator(skill_cls: Type['BaseSkill']):
            cls._skills[name] = skill_cls
            return skill_cls
        return decorator

    @classmethod
    def get(cls, name: str, **kwargs: Any) -> 'BaseSkill':
        """获取 Skill 实例 (单例)"""
        if name not in cls._instances:
            if name not in cls._skills:
                raise ValueError(f"Unknown skill: {name}")
            cls._instances[name] = cls._skills[name](**kwargs)
        return cls._instances[name]

    @classmethod
    def get_all_tools(cls) -> list:
        """获取所有 Skill 的工具"""
        tools = []
        for skill in cls._instances.values():
            tools.extend(skill.get_tools())
        return tools


# 装饰器快捷方式
def register_skill(name: str):
    return SkillRegistry.register(name)
```

### 9.6 MarketAgent 实现

**文件**: `app/agents/market/agent.py`

```python
from app.agent_core.base import BaseAgent
from app.skills.registry import SkillRegistry
from typing import Any, Callable, List

class MarketAgent(BaseAgent):
    """市场分析 Agent"""

    name = "market_agent"
    description = "市场分析与交易策略生成 Agent"

    def __init__(self):
        # 初始化 Skills
        self.market_skill = SkillRegistry.get('market_data')
        self.risk_skill = SkillRegistry.get('risk_calc')
        self.card_skill = SkillRegistry.get('card_builder')

    def get_system_prompt(self, **context: Any) -> str:
        """获取系统提示词"""
        from app.agents.market.prompts import MARKET_AGENT_PROMPT

        return MARKET_AGENT_PROMPT.format(
            wallet_address=context.get('wallet_address', ''),
            mode=context.get('mode', 'chat'),
            market_context=context.get('market_context', ''),
        )

    def get_tools(self) -> List[Callable]:
        """获取工具列表"""
        tools = []
        tools.extend(self.market_skill.get_tools())
        tools.extend(self.risk_skill.get_tools())
        tools.extend(self.card_skill.get_tools())
        return tools
```

### 9.7 MarketAgentRunner 执行器

**文件**: `app/agents/market/runner.py`

```python
from typing import AsyncIterator
from app.agents.market.agent import MarketAgent
from app.agent_core.streaming import SSEEvent
from app.agents.market.action_handler import ActionHandler
from app.agents.market.event_handler import EventHandler
from app.agents.market.task_manager import TaskManager
from app.agents.market.cards import CardBuilder

class MarketAgentRunner:
    """MarketAgent 执行器"""

    def __init__(self):
        self.agent = MarketAgent()
        self.action_handler = ActionHandler()
        self.event_handler = EventHandler()
        self.task_manager = TaskManager()
        self.card_builder = CardBuilder()

    async def run_stream(
        self,
        session_id: str,
        input_data: str | dict,
        context: dict,
    ) -> AsyncIterator[SSEEvent]:
        """流式运行 Agent"""

        # 1. 创建 DeepAgent 实例
        deep_agent = self.agent.create(**context)

        # 2. 处理输入
        if isinstance(input_data, dict):
            # Action 输入
            processed_input = await self.action_handler.process(input_data)
        else:
            # 文本输入
            processed_input = input_data

        # 3. 发送 start 事件
        yield SSEEvent(
            event='start',
            data={'session_id': session_id}
        )

        # 4. 流式执行
        async for event in deep_agent.astream(processed_input):
            # 处理事件
            sse_events = await self.event_handler.handle(event)
            for sse_event in sse_events:
                yield sse_event

        # 5. 发送 end 事件
        yield SSEEvent(
            event='end',
            data={
                'message': '完成',
                'is_complete': True,
            }
        )
```

### 9.8 MarketUseCase 业务编排

**文件**: `app/agents/market/usecase.py`

```python
from typing import AsyncIterator
from app.agents.market.runner import MarketAgentRunner
from app.agent_core.session import SessionManager
from app.agent_core.streaming import SSEEvent
import asyncio

class SSEConcurrencyError(Exception):
    """SSE 并发错误"""
    pass

class MarketUseCase:
    """市场 Agent 用例层"""

    def __init__(self, runner: MarketAgentRunner):
        self.runner = runner
        self.session_manager = SessionManager()
        self._active_sessions: dict[str, asyncio.Event] = {}

    async def chat_stream(
        self,
        session_id: str | None,
        input_data: str | dict,
        wallet_address: str | None = None,
        model: str | None = None,
        mode: str = 'chat',
        context: dict | None = None,
    ) -> AsyncIterator[SSEEvent]:
        """流式聊天"""

        # 1. 会话管理
        if session_id:
            # 续期会话
            session = await self.session_manager.get(session_id)
            if not session:
                session = await self.session_manager.create(session_id)
        else:
            # 新建会话
            session_id = await self.session_manager.create_new()
            session = await self.session_manager.get(session_id)

        # 2. 并发检查
        if session_id in self._active_sessions:
            raise SSEConcurrencyError(f"Session {session_id} is already active")

        # 3. 标记活跃
        self._active_sessions[session_id] = asyncio.Event()

        try:
            # 4. 构建上下文
            full_context = {
                'session_id': session_id,
                'wallet_address': wallet_address,
                'model': model,
                'mode': mode,
                **(context or {}),
                'history': session.get('history', []),
            }

            # 5. 执行 Agent
            async for event in self.runner.run_stream(
                session_id=session_id,
                input_data=input_data,
                context=full_context,
            ):
                yield event

            # 6. 更新历史
            await self.session_manager.append_history(
                session_id,
                input_data,
                'user' if isinstance(input_data, str) else 'action'
            )

        finally:
            # 7. 清理
            del self._active_sessions[session_id]
```

---

## 10. API 端点规格

### 10.1 POST /api/agent/trading/stream

**文件**: `app/api/agent/trading.py`

#### 请求

```typescript
// Content-Type: application/json
interface ChatStreamRequest {
  session_id?: string;          // 会话ID (续期用)
  input: string | ActionPayload; // 用户输入或 Action
  wallet_address?: string;       // 钱包地址
  model?: string;               // AI 模型
  mode?: 'chat' | 'agent';      // 对话模式
  context?: {
    strategy_id?: string;
    symbol?: string;
    market_data?: MarketData;
    positions?: Position[];
  };
}
```

#### 响应

```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive

event: start
data: {"session_id": "sess_xxx"}

event: token
data: {"content": "..."}

event: step
data: {"step": 1, "title": "...", "content": "...", "status": "..."}

event: card
data: {"scenario": "...", "data": {...}}

event: end
data: {"message": "完成", "is_complete": true}
```

#### 错误响应

```
event: error
data: {"code": "ERROR_CODE", "message": "错误描述"}
```

| 错误代码 | 说明 |
|---------|------|
| `SESSION_NOT_FOUND` | 会话不存在 |
| `SESSION_ACTIVE` | 会话已有活跃连接 |
| `RATE_LIMIT` | 请求频率限制 |
| `LLM_ERROR` | LLM 调用失败 |
| `INTERNAL_ERROR` | 内部错误 |

### 10.2 GET /health

```json
{
  "status": "healthy",
  "timestamp": "2026-01-12T03:54:03.206610Z",
  "version": "0.1.0",
  "environment": "development",
  "checks": {
    "api": "healthy",
    "database": "healthy",
    "redis": "healthy"
  }
}
```

### 10.3 GET /api/agent/trading/config

```json
{
  "default_model": "anthropic/claude-sonnet-4",
  "available_models": [
    "anthropic/claude-sonnet-4",
    "openai/gpt-4o",
    "deepseek/deepseek-chat"
  ],
  "features": {
    "streaming": true,
    "cards": true,
    "tools": true
  }
}
```

---

## 11. 类型定义完整清单

### 11.1 前端类型

**文件**: `frontend/web-app/src/types/riverbit.ts`

```typescript
// ============ SSE 事件类型 ============

export type SSEEventType =
  | 'start'
  | 'token'
  | 'step'
  | 'card'
  | 'end'
  | 'error';

export interface SSEStartEvent {
  session_id: string;
}

export interface SSETokenEvent {
  content: string;
}

export interface SSEStepEvent {
  step: number;
  title: string;
  content: string;
  status: 'processing' | 'completed';
  duration?: number;
}

export interface SSECardEvent {
  scenario: CardScenario;
  data: CardData;
}

export interface SSEEndEvent {
  message: string;
  is_complete: boolean;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

export interface SSEErrorEvent {
  code: string;
  message: string;
}

// ============ 卡片类型 ============

export type CardScenario =
  | 'STRATEGY_TYPE'
  | 'STRATEGY_CONFIG'
  | 'QUICK_TRADE'
  | 'EXECUTION_RESULT'
  | 'CLARIFICATION'
  | 'MARKET_INSIGHT'
  | 'RISK_ALERT'
  | 'CONFIRMATION';

export type CardData =
  | StrategyTypeCardData
  | StrategyConfigCardData
  | QuickTradeCardData
  | ExecutionResultCardData
  | ClarificationCardData
  | MarketInsightCardData
  | RiskAlertCardData
  | ConfirmationCardData;

// ============ Action 类型 ============

export type ActionType =
  | 'select'
  | 'confirm'
  | 'cancel'
  | 'modify'
  | 'submit';

export interface ActionPayload {
  action: ActionType;
  payload: Record<string, any>;
  card_id?: string;
  timestamp?: number;
}

// ============ 请求/响应类型 ============

export interface ChatStreamRequest {
  session_id?: string;
  input: string | ActionPayload;
  wallet_address?: string;
  model?: string;
  mode?: 'chat' | 'agent';
  context?: ChatContext;
}

export interface ChatContext {
  strategy_id?: string;
  symbol?: string;
  market_data?: {
    price: number;
    change_24h: number;
    volume_24h: number;
  };
  positions?: Array<{
    symbol: string;
    side: 'long' | 'short';
    size: number;
    entry_price: number;
    pnl: number;
  }>;
}

// ============ 消息类型 ============

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  card?: SSECardEvent;
}

// ============ 思考步骤类型 ============

export interface ThinkingStep {
  step: number;
  title: string;
  content: string;
  status: 'processing' | 'completed';
  duration?: number;
}
```

---

## 12. 文件路径索引

### 12.1 前端核心文件

| 文件 | 行数 | 功能 |
|------|------|------|
| `src/app/layout.tsx` | ~80 | 根布局 + Providers |
| `src/app/page.tsx` | ~10 | 入口重定向 |
| `src/app/chat/page.tsx` | ~150 | Chat 页面 |
| `src/components/layout/A2UILayout.tsx` | ~250 | A2UI 布局 |
| `src/components/layout/FunctionalSidebar.tsx` | ~300 | 功能侧边栏 |
| `src/components/strategy/ChatInterface.tsx` | ~450 | 聊天界面 |
| `src/lib/sse-client.ts` | ~250 | SSE 客户端 |
| `src/hooks/useRiverBitChat.ts` | ~280 | 聊天 Hook |
| `src/store/riverbit.ts` | ~180 | Zustand Store |
| `src/types/riverbit.ts` | ~300 | 类型定义 |
| `src/components/insight/InsightCard.tsx` | ~200 | 卡片组件 |
| `src/app/api/ai/chat/stream/route.ts` | ~350 | API 路由 |

### 12.2 后端核心文件

| 文件 | 行数 | 功能 |
|------|------|------|
| `app/main.py` | ~60 | FastAPI 入口 |
| `app/agent_core/base.py` | ~80 | BaseAgent |
| `app/skills/base.py` | ~50 | BaseSkill |
| `app/skills/registry.py` | ~60 | SkillRegistry |
| `app/agents/market/agent.py` | ~100 | MarketAgent |
| `app/agents/market/runner.py` | ~150 | AgentRunner |
| `app/agents/market/usecase.py` | ~120 | UseCase |
| `app/api/agent/trading.py` | ~200 | API 端点 |
| `app/config/settings.py` | ~80 | 配置 |

---

## 附录 A: 环境变量清单

### 前端 (.env.local)

```env
# API
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_RIVERBIT_URL=http://localhost:8000
AI_ORCHESTRATOR_URL=http://localhost:8000

# OpenRouter (降级模式)
OPENROUTER_API_KEY=sk-or-xxx
OPENROUTER_API_URL=https://openrouter.ai/api/v1

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=Riverbit AI
```

### 后端 (.env)

```env
# App
ENVIRONMENT=development
LOG_LEVEL=INFO

# LLM
OPENROUTER_API_KEY=sk-or-xxx
AGENT_MODEL=anthropic/claude-sonnet-4

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=
DB_NAME=riverbit

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Security
SECRET_KEY=your-secret-key
```

---

## 附录 B: 常见问题排查

### B.1 SSE 连接失败

**症状**: 前端无法接收流式响应

**排查步骤**:
1. 检查 `Content-Type` 是否为 `text/event-stream`
2. 检查 CORS 配置
3. 检查超时设置 (默认 30 秒)
4. 检查后端日志

### B.2 会话续期失败

**症状**: `session_id` 无效

**排查步骤**:
1. 检查 `localStorage` 中的 `riverbit-storage`
2. 检查后端会话存储 (Redis)
3. 会话过期时间默认 24 小时

### B.3 卡片不显示

**症状**: 收到 `card` 事件但 UI 无反应

**排查步骤**:
1. 检查 `scenario` 是否在 `CARD_COMPONENT_MAP` 中
2. 检查 `pendingCard` 状态
3. 检查卡片数据结构是否符合预期

---

**文档结束**

*最后更新: 2026-01-12*
*维护者: Riverbit Development Team*
