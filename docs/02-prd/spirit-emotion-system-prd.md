# Spirit Emotion System PRD

> Spirit 情感系统 - 让 AI 伴侣有情绪地交流

**Version**: 1.0.0  
**Created**: 2026-01-05  
**Status**: Draft  
**Author**: Delta Terminal Team

---

## 1. 概述

### 1.1 背景

当前 Spirit 系统具备基础的人格配置 (Spirit.md) 和多轮对话能力，但缺乏**情感表达**。用户与 Spirit 交互时，无法感知 AI 的"心情"变化，导致交互体验机械化。

### 1.2 目标

为 Spirit 系统增加**情感引擎 (Emotion Engine)**，实现：

1. Spirit 能根据交互事件产生情感状态变化
2. 情感状态驱动前端视觉表现 (SpiritOrb 颜色/动画)
3. 情感状态影响响应文本的语气和风格
4. 情感状态通过 SSE 实时同步到前端

### 1.3 核心原则

```
"Spirit is not a tool that users configure,
 but a companion that learns and adapts."
```

- **AI Proposer, Human Approver**: Spirit 提出建议，用户批准执行
- **情感真实感**: 情感变化应符合交互上下文，不突兀
- **情感衰减**: 情感随时间自然回归平静状态
- **可预测性**: 相同事件应产生相似的情感响应

---

## 2. 情感状态定义

### 2.1 六种基础情感

| 情感 | 英文         | 触发场景               | 视觉表现     |
| ---- | ------------ | ---------------------- | ------------ |
| 平静 | `calm`       | 默认状态、闲聊         | 青色慢脉冲   |
| 好奇 | `curious`    | 发现机会、分析市场     | 紫色波动     |
| 兴奋 | `excited`    | 交易成功、里程碑       | 绿色弹跳     |
| 担忧 | `concerned`  | 检测到风险、市场波动   | 橙色抖动     |
| 沮丧 | `frustrated` | 用户忽视警告、重复错误 | 红色剧烈抖动 |
| 骄傲 | `proud`      | 用户达成目标           | 金色光晕     |

### 2.2 情感状态数据结构

```typescript
interface SpiritEmotionState {
  current: SpiritEmotion // 当前情感
  intensity: number // 强度 0.0 - 1.0
  triggered_by: string // 触发原因
  timestamp: string // ISO 8601 时间戳
}
```

### 2.3 情感视觉映射

```typescript
interface SpiritEmotionVisual {
  emoji: string // 表情符号
  color_primary: string // 主色 (Hex)
  color_secondary: string // 辅色 (Hex)
  animation: SpiritEmotionAnimation // 动画类型
  intensity: number // 动画强度
}

type SpiritEmotionAnimation =
  | 'pulse' // 脉冲 (calm)
  | 'wave' // 波动 (curious)
  | 'bounce' // 弹跳 (excited)
  | 'shake' // 抖动 (concerned, frustrated)
  | 'glow' // 光晕 (proud)
  | 'none' // 无动画
```

### 2.4 视觉配置表

| Emotion    | Primary | Secondary | Animation | Base Intensity |
| ---------- | ------- | --------- | --------- | -------------- |
| calm       | #00ffff | #0088ff   | pulse     | 0.3            |
| curious    | #a020f0 | #00ffff   | wave      | 0.5            |
| excited    | #00ff00 | #ccff00   | bounce    | 0.8            |
| concerned  | #ffaa00 | #ff4400   | shake     | 0.6            |
| frustrated | #ff6600 | #ff0000   | shake     | 0.9            |
| proud      | #ffd700 | #ffaa00   | glow      | 0.7            |

---

## 3. 情感触发机制

### 3.1 触发器类型

```typescript
type EmotionTrigger =
  | 'opportunity_found' // → curious
  | 'trade_success' // → excited
  | 'trade_failure' // → concerned
  | 'risk_detected' // → concerned
  | 'user_ignored_warning' // → frustrated (累积)
  | 'milestone_reached' // → proud
  | 'strategy_created' // → excited
  | 'backtest_complete' // → curious
  | 'market_volatile' // → concerned
  | 'idle' // → calm
  | 'user_greeting' // → calm
  | 'error_occurred' // → concerned
```

### 3.2 状态转换规则

```
┌──────────────────────────────────────────────────────────────┐
│                    Emotion State Machine                      │
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   opportunity_found ──────────────────────► curious          │
│   trade_success ──────────────────────────► excited          │
│   trade_failure ──────────────────────────► concerned        │
│   risk_detected ──────────────────────────► concerned        │
│   concerned + user_ignored_warning ───────► frustrated       │
│   milestone_reached ──────────────────────► proud            │
│   strategy_created ───────────────────────► excited          │
│   * + idle (decay) ───────────────────────► calm             │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

### 3.3 情感衰减机制

- **衰减间隔**: 30 秒
- **衰减速率**: 每次 intensity -= 0.1
- **最小强度**: 0.2 (低于此值回归 calm)
- **默认情感**: calm

### 3.4 累积效应

当用户**连续忽视警告**时：

- 第 1-2 次: concerned (intensity 0.6)
- 第 3+ 次: frustrated (intensity += 0.1, max 1.0)
- 当 trade_success/milestone_reached 时: 累积计数减 1

---

## 4. Output Adapter 设计

### 4.1 输出格式类型

Spirit 的响应可以有三种输出格式：

| 格式           | 用途                 | 数据结构          |
| -------------- | -------------------- | ----------------- |
| `chat`         | 纯文本消息           | ChatOutput        |
| `insight_card` | A2UI 交互卡片        | InsightCardOutput |
| `canvas`       | 全屏面板 (回测/部署) | CanvasOutput      |

### 4.2 内容类型到输出格式映射

| ContentType       | Default Format | Conditions          |
| ----------------- | -------------- | ------------------- |
| greeting          | chat           | -                   |
| acknowledgment    | chat           | -                   |
| explanation       | chat           | -                   |
| question          | chat           | -                   |
| error             | chat           | -                   |
| strategy_proposal | insight_card   | hasParams=true      |
| market_analysis   | insight_card   | hasParams=true      |
| risk_alert        | insight_card   | -                   |
| trade_signal      | insight_card   | -                   |
| clarification     | insight_card   | -                   |
| backtest_result   | canvas         | hasComplexData=true |

### 4.3 Formatter 职责

#### ChatFormatter

- 根据人格 traits 调整语气 (warmth, formality)
- 根据 verbosity 调整长度
- 根据 emoji_usage 添加表情
- 根据情感添加前缀 (e.g., "好消息！", "请注意：")

#### InsightFormatter

- 生成 InsightCard 数据结构
- 根据 detail_level 过滤参数 (level 1 vs level 2)
- 根据 always_show_confidence 显示/隐藏置信度

#### CanvasFormatter

- 生成 Canvas 面板数据
- 根据 prefers_visual 决定数据采样密度
- 格式化标题和模式标签

---

## 5. API 设计

### 5.1 获取情感状态

```
GET /api/v1/spirit/emotion
```

**Response**:

```json
{
  "success": true,
  "data": {
    "state": {
      "current": "curious",
      "intensity": 0.7,
      "triggered_by": "market_analysis",
      "timestamp": "2026-01-05T10:30:00Z"
    },
    "visual": {
      "emoji": "🤔",
      "color_primary": "#a020f0",
      "color_secondary": "#00ffff",
      "animation": "wave",
      "intensity": 0.7
    },
    "history": [...]
  }
}
```

### 5.2 触发情感变化

```
POST /api/v1/spirit/emotion/trigger
```

**Request**:

```json
{
  "trigger": "trade_success",
  "context": "BTC profit +5%"
}
```

**Response**:

```json
{
  "success": true,
  "data": {
    "state": { "current": "excited", "intensity": 0.8, ... },
    "visual": { ... }
  }
}
```

### 5.3 消息响应增强

`POST /api/v1/spirit/message` 响应现在包含情感状态：

```json
{
  "success": true,
  "data": {
    "sessionId": "...",
    "response": "...",
    "state": "awaiting_input",
    "emotion": {
      "current": "excited",
      "intensity": 0.8,
      "triggered_by": "strategy_completed",
      "timestamp": "..."
    },
    "emotionVisual": {
      "emoji": "🎉",
      "color_primary": "#00ff00",
      ...
    },
    "output": {
      "format": "chat",
      "content": { ... }
    }
  }
}
```

### 5.4 SSE 情感事件

```
GET /api/v1/spirit/stream
```

新增事件类型 `emotion_change`:

```
event: emotion_change
data: {
  "emotion": { "current": "excited", "intensity": 0.8, ... },
  "visual": { ... }
}
```

---

## 6. 前端集成

### 6.1 Store 增强

`spiritStore.ts` 新增状态：

```typescript
interface SpiritRuntimeState {
  // ... existing fields
  emotion: SpiritEmotionState | null;
  emotionVisual: SpiritEmotionVisual | null;
}

// Actions
setEmotion(emotion, visual): void
clearEmotion(): void

// Selectors
selectEmotion(state): SpiritEmotionState | null
selectEmotionVisual(state): SpiritEmotionVisual | null
```

### 6.2 SpiritOrb 增强

优先使用情感视觉配置：

```typescript
function SpiritOrb() {
  const emotionVisual = useSpiritStore(selectEmotionVisual);
  const storeState = useSpiritStore(s => s.currentState);

  // 如果有情感视觉，优先使用
  if (emotionVisual) {
    return <OrbMesh
      primaryColor={emotionVisual.color_primary}
      secondaryColor={emotionVisual.color_secondary}
      turbulence={animationToTurbulence[emotionVisual.animation]}
      intensity={emotionVisual.intensity}
    />;
  }

  // 否则使用 SpiritState 配置
  return <OrbMesh {...visualConfig[storeState]} />;
}
```

### 6.3 SSE 订阅

`useSpiritConnection.ts`:

```typescript
useEffect(() => {
  const unsubscribeEmotion = spiritSSEClient.onEmotionChange((event) => {
    setEmotion(event.emotion, event.visual)
  })

  return () => unsubscribeEmotion()
}, [])
```

---

## 7. 架构图

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Backend (strategy-service)                   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                      DecisionEngine                          │   │
│  │  ┌───────────────┐  ┌───────────────┐  ┌─────────────────┐  │   │
│  │  │ContextManager │  │DialogueManager│  │ProfileManager   │  │   │
│  │  └───────────────┘  └───────────────┘  └─────────────────┘  │   │
│  │  ┌───────────────┐  ┌───────────────┐                       │   │
│  │  │EmotionEngine  │  │OutputAdapter  │                       │   │
│  │  │ - State Machine│  │ - ChatFmt    │                       │   │
│  │  │ - Decay Timer  │  │ - InsightFmt │                       │   │
│  │  │ - History      │  │ - CanvasFmt  │                       │   │
│  │  └───────────────┘  └───────────────┘                       │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                              │                                      │
│                              ▼                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                    Spirit Routes                             │   │
│  │  POST /spirit/message      GET /spirit/emotion               │   │
│  │  POST /spirit/emotion/trigger   GET /spirit/stream (SSE)     │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
                              │
                              │ SSE (emotion_change)
                              ▼
┌─────────────────────────────────────────────────────────────────────┐
│                         Frontend (web-app)                          │
│                                                                     │
│  ┌─────────────────┐  ┌───────────────────┐  ┌─────────────────┐   │
│  │ spiritSSE.ts    │──│ spiritStore.ts    │──│ SpiritOrb.tsx   │   │
│  │ (SSE Client)    │  │ (emotion state)   │  │ (Visual render) │   │
│  └─────────────────┘  └───────────────────┘  └─────────────────┘   │
│                              │                                      │
│                              ▼                                      │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  useSpiritConnection.ts (Auto subscribe & update store)     │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 8. 验收标准

### 8.1 功能验收

| ID    | 验收条件                              | 优先级 |
| ----- | ------------------------------------- | ------ |
| AC-01 | Spirit 能根据事件触发情感变化         | P0     |
| AC-02 | 情感随时间自动衰减回 calm             | P0     |
| AC-03 | SpiritOrb 颜色/动画反映当前情感       | P0     |
| AC-04 | /spirit/message 响应包含 emotion 字段 | P0     |
| AC-05 | SSE 推送 emotion_change 事件          | P1     |
| AC-06 | 情感历史可查询 (近 10 条)             | P1     |
| AC-07 | 累积警告提升 frustrated 强度          | P2     |

### 8.2 性能要求

- 情感状态变化 < 50ms 传播到前端
- EmotionEngine 内存占用 < 1MB
- SSE 连接支持 1000+ 并发

### 8.3 安全约束

- 情感触发 API 需要认证
- 不能通过 API 直接设置情感状态 (只能 trigger)

---

## 9. 实现计划

### Phase 0: 基础设施 ✅ 已完成

- Spirit Profile Schema 设计
- TypeScript 类型定义
- 数据库迁移

### Phase 1: Profile Manager ✅ 已完成

- SpiritProfileManager (CRUD)
- LearningAgent (Pattern detection)
- DecisionEngine 集成

### Phase 2: Emotion Engine ✅ 已完成

- EmotionEngine (State machine)
- OutputAdapter (Format routing)
- Formatters (Chat/Insight/Canvas)
- API 端点

### Phase 3: Frontend Integration ✅ 已完成

- spiritStore 情感状态
- SpiritOrb 情感视觉
- SSE 订阅

### Phase 4: 优化与测试 (待定)

- 单元测试覆盖
- E2E 测试
- 性能优化

---

## 10. 参考文档

- [Spirit Profile Schema](../design/spirit-profile-schema.md)
- [A2UI System Architecture](../architecture/a2ui-system.md)
- [SSE Implementation Summary](../stories/SSE_IMPLEMENTATION_SUMMARY.md)

---

## 11. 变更记录

| 日期       | 版本  | 变更内容 | 作者                |
| ---------- | ----- | -------- | ------------------- |
| 2026-01-05 | 1.0.0 | 初始版本 | Delta Terminal Team |
