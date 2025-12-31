# 新用户引导流程设计规范

> **版本**: 1.0.0
> **更新日期**: 2025-12-29
> **状态**: MVP 必需

---

## 1. 概述

### 1.1 目标

为首次使用 Delta Terminal 的用户提供流畅的引导体验，确保用户在 **5 分钟内** 理解核心概念并成功创建第一个策略。

### 1.2 设计原则

| 原则 | 描述 |
|-----|------|
| **渐进式披露** | 只在需要时展示相关信息，避免信息过载 |
| **即时反馈** | 每一步操作都有清晰的视觉反馈 |
| **可跳过** | 有经验的用户可以跳过引导 |
| **可恢复** | 用户可以随时重启引导流程 |
| **AI 辅助** | Trading Spirit 全程陪伴，提供语境化帮助 |

---

## 2. 用户流程

### 2.1 流程概览

```mermaid
flowchart TD
    A[注册/登录成功] --> B{首次登录?}
    B -->|是| C[Welcome Screen]
    B -->|否| D[主界面]

    C --> E[用户画像收集]
    E --> F[核心功能介绍]
    F --> G[Trading Spirit 见面]
    G --> H[引导创建策略]
    H --> I[模拟回测体验]
    I --> J[完成引导]
    J --> D

    C -.->|跳过| D
    E -.->|跳过| F
    F -.->|跳过| G
```

### 2.2 详细步骤

#### Step 1: Welcome Screen

**目的**: 建立第一印象，传达产品价值

**界面元素**:
```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│              🌟 欢迎来到 Delta Terminal                      │
│                                                             │
│         无代码 AI 自动交易 · 智能策略，轻松上手                 │
│                                                             │
│     [SpiritOrb 动画 - 友好招手状态]                           │
│                                                             │
│         "嗨！我是你的交易精灵，让我帮你开启智能交易之旅 ✨"        │
│                                                             │
│                                                             │
│            [ 开始探索 ]       [ 我是老手，跳过 ]              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

**交互**:
- SpiritOrb 以友好动画进入
- "开始探索" 按钮突出显示
- "跳过" 链接低调但可见

---

#### Step 2: 用户画像收集 (可选)

**目的**: 个性化后续体验

**问题设计** (最多 3 个问题):

```typescript
interface OnboardingProfile {
  // Q1: 交易经验
  tradingExperience: 'beginner' | 'intermediate' | 'advanced';

  // Q2: 主要目标
  primaryGoal: 'learn' | 'automate' | 'optimize';

  // Q3: 关注市场 (可多选)
  markets: ('crypto' | 'stocks' | 'forex')[];
}
```

**界面设计**:
```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│              让我更好地了解你 (1/3)                           │
│                                                             │
│         你的交易经验如何？                                    │
│                                                             │
│         ┌─────────────────────────────────────┐             │
│         │ 🌱 新手 - 刚接触量化交易              │             │
│         └─────────────────────────────────────┘             │
│         ┌─────────────────────────────────────┐             │
│         │ 🌿 有经验 - 有一定交易基础            │             │
│         └─────────────────────────────────────┘             │
│         ┌─────────────────────────────────────┐             │
│         │ 🌳 专业 - 熟悉量化策略开发            │             │
│         └─────────────────────────────────────┘             │
│                                                             │
│                    [ 下一步 ]    [ 跳过全部 ]                │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

#### Step 3: 核心功能介绍

**目的**: 快速理解产品能力

**采用轮播卡片形式** (3-4 张):

| 卡片 | 标题 | 描述 | 插图 |
|-----|------|------|------|
| 1 | AI 对话创策略 | "用自然语言描述你的交易想法，AI 自动生成策略" | Chat 界面示意 |
| 2 | 智能回测验证 | "历史数据模拟，验证策略效果" | 回测图表示意 |
| 3 | 一键自动执行 | "策略批准后，24/7 自动执行交易" | 监控面板示意 |
| 4 | 风险全程守护 | "多层风控保护，交易更安心" | 风控指标示意 |

**交互**:
- 左右滑动切换
- 底部进度指示器
- 最后一张显示 "开始体验" 按钮

---

#### Step 4: Trading Spirit 见面

**目的**: 建立与 AI 的情感连接

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│             [SpiritOrb - 缓慢旋转发光状态]                    │
│                                                             │
│              我是 Delta，你的专属交易精灵                      │
│                                                             │
│         "我会帮你分析市场、生成策略、管理风险。                  │
│          有任何问题，随时和我聊聊！"                            │
│                                                             │
│         ┌─────────────────────────────────────┐             │
│         │ 💡 你可以这样和我说:                  │             │
│         │                                     │             │
│         │ • "帮我创建一个 RSI 策略"             │             │
│         │ • "分析一下 BTC 最近的走势"           │             │
│         │ • "回测这个策略的历史表现"            │             │
│         └─────────────────────────────────────┘             │
│                                                             │
│                     [ 开始对话 ]                             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

#### Step 5: 引导创建第一个策略

**目的**: 通过实践学习核心流程

**采用 Coachmark + 高亮遮罩方式**:

```typescript
interface CoachmarkStep {
  target: string;        // 目标元素选择器
  title: string;         // 标题
  content: string;       // 说明文字
  position: 'top' | 'bottom' | 'left' | 'right';
  action?: 'click' | 'type' | 'wait';
}

const firstStrategyGuide: CoachmarkStep[] = [
  {
    target: '#chat-input',
    title: '在这里输入你的想法',
    content: '试试输入: "创建一个简单的 RSI 超卖策略"',
    position: 'top',
    action: 'type'
  },
  {
    target: '#insight-card',
    title: '策略提案卡片',
    content: 'AI 生成的策略会显示在这里，点击查看详情',
    position: 'left',
    action: 'click'
  },
  {
    target: '#canvas-panel',
    title: '策略画布',
    content: '在这里查看策略详情，调整参数',
    position: 'left',
    action: 'wait'
  },
  {
    target: '#approve-button',
    title: '批准策略',
    content: '满意后点击批准，策略就创建完成了！',
    position: 'bottom',
    action: 'click'
  }
];
```

**视觉效果**:
- 目标元素高亮，其他区域半透明遮罩
- Coachmark 气泡指向目标元素
- 进度指示 "第 1 步，共 4 步"

---

#### Step 6: 模拟回测体验 (可选)

**目的**: 展示策略验证能力

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│         🎉 策略创建成功！                                     │
│                                                             │
│         想看看它在过去 30 天的表现吗？                         │
│                                                             │
│         [ 运行模拟回测 ]      [ 稍后再说 ]                    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

如果用户选择回测:
- 显示简化的回测进度
- 展示关键指标 (收益率、胜率、最大回撤)
- 解释每个指标的含义 (Tooltip)

---

#### Step 7: 完成引导

**目的**: 总结并过渡到主界面

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│              ✨ 你已经准备好了！                               │
│                                                             │
│         [SpiritOrb - 欢庆动画]                               │
│                                                             │
│         你学会了:                                            │
│         ✓ 与 AI 对话创建策略                                  │
│         ✓ 查看和调整策略参数                                  │
│         ✓ 批准策略开始执行                                    │
│                                                             │
│         接下来你可以:                                        │
│         • 探索更多策略模板                                    │
│         • 连接交易所开始实盘                                  │
│         • 查看帮助中心                                       │
│                                                             │
│                   [ 进入主界面 ]                             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. 技术实现

### 3.1 状态管理

```typescript
// stores/useOnboardingStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface OnboardingState {
  // 是否完成引导
  isCompleted: boolean;

  // 当前步骤
  currentStep: number;

  // 用户画像
  profile: OnboardingProfile | null;

  // 跳过的步骤
  skippedSteps: number[];

  // 完成时间
  completedAt: string | null;

  // Actions
  setStep: (step: number) => void;
  setProfile: (profile: OnboardingProfile) => void;
  skipStep: (step: number) => void;
  complete: () => void;
  reset: () => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      isCompleted: false,
      currentStep: 0,
      profile: null,
      skippedSteps: [],
      completedAt: null,

      setStep: (step) => set({ currentStep: step }),
      setProfile: (profile) => set({ profile }),
      skipStep: (step) => set((state) => ({
        skippedSteps: [...state.skippedSteps, step]
      })),
      complete: () => set({
        isCompleted: true,
        completedAt: new Date().toISOString()
      }),
      reset: () => set({
        isCompleted: false,
        currentStep: 0,
        skippedSteps: [],
        completedAt: null
      })
    }),
    { name: 'delta-onboarding' }
  )
);
```

### 3.2 组件结构

```
src/components/onboarding/
├── OnboardingProvider.tsx      # 引导流程容器
├── WelcomeScreen.tsx           # Step 1: 欢迎界面
├── ProfileQuestions.tsx        # Step 2: 用户画像
├── FeatureCarousel.tsx         # Step 3: 功能介绍
├── SpiritIntroduction.tsx      # Step 4: Spirit 见面
├── CoachmarkOverlay.tsx        # Step 5: 引导遮罩
├── BacktestDemo.tsx            # Step 6: 回测演示
├── CompletionScreen.tsx        # Step 7: 完成界面
├── OnboardingProgress.tsx      # 进度指示器
└── SkipButton.tsx              # 跳过按钮
```

### 3.3 Coachmark 实现

```typescript
// components/onboarding/CoachmarkOverlay.tsx
interface CoachmarkOverlayProps {
  steps: CoachmarkStep[];
  currentStep: number;
  onNext: () => void;
  onSkip: () => void;
}

export function CoachmarkOverlay({
  steps,
  currentStep,
  onNext,
  onSkip
}: CoachmarkOverlayProps) {
  const step = steps[currentStep];
  const targetRef = useRef<HTMLElement | null>(null);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    targetRef.current = document.querySelector(step.target);
    if (targetRef.current) {
      const rect = targetRef.current.getBoundingClientRect();
      setPosition(calculatePosition(rect, step.position));

      // 高亮目标元素
      targetRef.current.classList.add('onboarding-highlight');
    }

    return () => {
      targetRef.current?.classList.remove('onboarding-highlight');
    };
  }, [step]);

  return (
    <>
      {/* 半透明遮罩 */}
      <div className="fixed inset-0 bg-black/60 z-50" />

      {/* 高亮穿透区域 */}
      <div
        className="fixed z-51 ring-4 ring-primary rounded-lg"
        style={{
          top: targetRef.current?.getBoundingClientRect().top,
          left: targetRef.current?.getBoundingClientRect().left,
          width: targetRef.current?.offsetWidth,
          height: targetRef.current?.offsetHeight,
        }}
      />

      {/* Coachmark 气泡 */}
      <div
        className="fixed z-52 bg-card rounded-lg shadow-xl p-4 max-w-sm"
        style={position}
      >
        <h4 className="font-semibold text-lg">{step.title}</h4>
        <p className="text-muted-foreground mt-1">{step.content}</p>

        <div className="flex justify-between items-center mt-4">
          <span className="text-sm text-muted-foreground">
            {currentStep + 1} / {steps.length}
          </span>
          <div className="space-x-2">
            <Button variant="ghost" size="sm" onClick={onSkip}>
              跳过
            </Button>
            <Button size="sm" onClick={onNext}>
              {currentStep === steps.length - 1 ? '完成' : '下一步'}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
```

---

## 4. 埋点与分析

### 4.1 关键事件

| 事件名 | 触发时机 | 属性 |
|-------|---------|------|
| `onboarding_started` | 开始引导 | - |
| `onboarding_step_viewed` | 查看某步骤 | `step_number`, `step_name` |
| `onboarding_step_skipped` | 跳过某步骤 | `step_number`, `step_name` |
| `onboarding_profile_submitted` | 提交用户画像 | `experience`, `goal`, `markets` |
| `onboarding_first_strategy_created` | 创建第一个策略 | `strategy_type`, `duration_seconds` |
| `onboarding_completed` | 完成引导 | `total_duration`, `steps_skipped` |
| `onboarding_abandoned` | 中途退出 | `last_step`, `duration_seconds` |

### 4.2 关键指标

| 指标 | 目标 | 计算方式 |
|-----|------|---------|
| **完成率** | >70% | 完成引导用户 / 开始引导用户 |
| **平均完成时间** | <5min | SUM(完成时间) / 完成用户数 |
| **跳过率** | <30% | 跳过用户 / 开始引导用户 |
| **首策略成功率** | >80% | 成功创建策略 / 尝试创建用户 |

---

## 5. 降级策略

### 5.1 异常处理

| 场景 | 处理方式 |
|-----|---------|
| API 超时 | 显示重试按钮，允许跳过当前步骤 |
| 策略创建失败 | 友好提示，提供重试或跳过选项 |
| Spirit 不可用 | 降级为静态引导文案 |
| 网络断开 | 保存进度到本地，恢复后继续 |

### 5.2 A/B 测试

准备多个引导变体用于优化:

- **变体 A (完整版)**: 7 步完整引导
- **变体 B (精简版)**: 3 步快速引导 (欢迎 + Spirit + 创策略)
- **变体 C (视频引导)**: 2 分钟视频介绍 + 创策略

---

## 6. 后续迭代

### Phase 1 (MVP)
- [x] 基础 7 步引导流程
- [x] 用户画像收集
- [x] Coachmark 高亮引导
- [x] 进度持久化

### Phase 2
- [ ] 个性化内容 (基于用户画像)
- [ ] 多语言支持
- [ ] 视频/动画增强

### Phase 3
- [ ] 智能引导 (AI 判断用户熟练度)
- [ ] 上下文帮助 (任何时候呼出 Spirit)
- [ ] 引导效果分析仪表盘

---

## 7. 相关文档

- [A2UI 系统架构](../architecture/a2ui-system.md)
- [UI 设计规范](./UI设计规范.md)
- [Trading Spirit 设计](./trading-spirit.md)

---

**文档维护**: UX 设计团队
