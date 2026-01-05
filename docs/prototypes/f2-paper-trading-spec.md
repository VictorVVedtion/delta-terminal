# OpenAlpha F2: 模拟盘交易 - UI 设计规范

## 1. 整体布局

### 尺寸规格

- **设计分辨率**: 1920x1080px (Desktop)
- **最小支持分辨率**: 1366x768px
- **布局方式**: 固定三栏布局

### 布局结构

```
┌─────────────────────────────────────────────────────────────────┐
│                        顶部导航栏 (60px)                          │
├─────────────────┬───────────────┬──────────────────────────────┤
│                 │               │                              │
│   交易图表区    │  下单面板     │     持仓/历史区              │
│   (60%)         │  (25%)        │     (15%)                    │
│   1152px        │  480px        │     288px                    │
│                 │               │                              │
│                 │               │                              │
└─────────────────┴───────────────┴──────────────────────────────┘
```

## 2. 色彩系统

### 主题色

```css
/* 背景色 */
--bg-primary: #0a0a0f; /* 主背景 */
--bg-secondary: #1a1a24; /* 卡片背景 */
--bg-tertiary: #2a2a3a; /* 边框/分隔线 */

/* 功能色 */
--profit-green: #22c55e; /* 盈利/做多 */
--loss-red: #ef4444; /* 亏损/做空 */
--accent-cyan: #06b6d4; /* 强调/链接 */
--warning-yellow: #facc15; /* 警告 */

/* 文本色 */
--text-primary: #ffffff; /* 主文本 */
--text-secondary: #9ca3af; /* 次要文本 */
--text-tertiary: #6b7280; /* 辅助文本 */

/* 状态色 */
--hover-overlay: rgba(255, 255, 255, 0.05);
--active-overlay: rgba(255, 255, 255, 0.1);
--disabled-opacity: 0.4;
```

## 3. 顶部导航栏 (60px)

### 布局结构

```
┌─────────────────────────────────────────────────────────────────┐
│ [Logo] OpenAlpha  [模拟盘▼][实盘]  ···  $10,000.00  +$234.56 [⚙]│
└─────────────────────────────────────────────────────────────────┘
```

### 组件详细设计

#### Logo + 产品名

- **位置**: 左侧，padding-left: 24px
- **Logo**: 32x32px 图标
- **文字**: "OpenAlpha", font-size: 18px, font-weight: 600
- **间距**: Logo 与文字间距 12px

#### 模式切换

- **位置**: Logo 右侧 40px
- **样式**: 标签页形式
  - 模拟盘: 高亮状态，background: #22C55E20, color: #22C55E, 带小绿点
  - 实盘: 默认状态，color: #9CA3AF
- **尺寸**: 每个标签 80px x 36px, border-radius: 8px
- **图标**: 模拟盘带绿色圆点 (6px diameter)

#### 账户信息

- **位置**: 右侧，padding-right: 24px
- **余额显示**:
  - 标签: "账户余额", font-size: 12px, color: #9CA3AF
  - 金额: "$10,000.00", font-size: 16px, font-weight: 600, color: #FFFFFF
- **今日盈亏**:
  - 标签: "今日盈亏", font-size: 12px, color: #9CA3AF
  - 金额: "+$234.56", font-size: 16px, font-weight: 600, color: #22C55E
  - 带上箭头图标 ↑

#### 设置图标

- **位置**: 最右侧
- **图标**: 齿轮图标, 20x20px, color: #9CA3AF
- **交互**: hover 变为 #FFFFFF

## 4. 左侧交易图表区 (60%, 1152px)

### 交易对选择器 (顶部)

```
┌────────────────────────────────────────────────────┐
│ BTC/USDT ▼  $42,356.78  +2.34%  ···  [搜索图标]  │
└────────────────────────────────────────────────────┘
```

#### 设计细节

- **高度**: 60px
- **背景**: #1A1A24
- **内边距**: 16px
- **交易对下拉**:
  - 文字: "BTC/USDT", font-size: 18px, font-weight: 600
  - 下拉图标: 12px
- **当前价格**:
  - "$42,356.78", font-size: 24px, font-weight: 700, color: #FFFFFF
- **24h 涨跌幅**:
  - "+2.34%", font-size: 16px, color: #22C55E
  - 背景: #22C55E20, padding: 4px 8px, border-radius: 4px
- **搜索图标**: 右侧，20x20px, color: #9CA3AF

### K 线图表区

```
┌────────────────────────────────────────────────────┐
│ [工具栏] 1m  5m  15m  1h  4h  1d  [指标] [画线]    │
├────────────────────────────────────────────────────┤
│                                                    │
│               TradingView 样式图表                 │
│           (蜡烛图 + 成交量 + 均线)                 │
│                                                    │
│                                                    │
└────────────────────────────────────────────────────┘
```

#### 时间周期工具栏

- **位置**: 图表顶部，左对齐
- **按钮**: 1m, 5m, 15m, 1h, 4h, 1d
- **样式**:
  - 默认: color: #9CA3AF, background: transparent
  - 激活: color: #06B6D4, background: #06B6D420, border-bottom: 2px solid #06B6D4
- **尺寸**: 每个按钮 48px x 32px

#### 图表样式

- **背景**: #0A0A0F
- **网格线**: #2A2A3A, 1px 实线
- **蜡烛颜色**:
  - 上涨: #22C55E (填充), #22C55E (边框)
  - 下跌: #EF4444 (填充), #EF4444 (边框)
- **成交量**:
  - 上涨: #22C55E40
  - 下跌: #EF444440
- **均线**:
  - MA5: #FACC15
  - MA10: #06B6D4
  - MA20: #A855F7

#### 十字光标

- **颜色**: #9CA3AF
- **样式**: 1px 虚线
- **标签背景**: #1A1A24
- **标签文字**: #FFFFFF, font-size: 12px

## 5. 中间下单面板 (25%, 480px)

### 整体结构

```
┌────────────────────────┐
│    [做多] [做空]        │
├────────────────────────┤
│ 订单类型: ⦿限价 ○市价  │
├────────────────────────┤
│ 价格: [42,356.78]      │
│ 数量: [___]  BTC       │
│ [25%][50%][75%][100%]  │
├────────────────────────┤
│ 杠杆: ━●━━━ 5x         │
├────────────────────────┤
│ 止损: [___]  USDT      │
│ 止盈: [___]  USDT      │
├────────────────────────┤
│ 预估开仓: $2,117.84    │
│ 手续费: $1.06          │
├────────────────────────┤
│  [确认做多]           │
└────────────────────────┘
```

### 组件详细设计

#### 方向切换按钮

- **布局**: 水平并排，gap: 8px
- **尺寸**: 每个按钮 216px x 48px
- **样式**:
  - 做多激活: background: #22C55E, color: #FFFFFF
  - 做空激活: background: #EF4444, color: #FFFFFF
  - 未激活: background: #2A2A3A, color: #9CA3AF
- **图标**: 上箭头(做多) / 下箭头(做空), 16px
- **圆角**: 8px

#### 订单类型选择

- **布局**: 单选按钮组
- **选项**: 限价单, 市价单
- **样式**:
  - 选中: 实心圆点 #06B6D4
  - 未选中: 空心圆 #6B7280
- **文字**: font-size: 14px, color: #FFFFFF

#### 价格/数量输入框

- **高度**: 44px
- **背景**: #1A1A24
- **边框**: 1px solid #2A2A3A
- **圆角**: 6px
- **文字**: font-size: 14px, color: #FFFFFF
- **单位标签**: 右侧，color: #9CA3AF
- **焦点状态**: border-color: #06B6D4

#### 百分比快捷按钮

- **布局**: 水平并排，gap: 4px
- **尺寸**: 每个按钮 104px x 32px
- **样式**:
  - 默认: background: #1A1A24, color: #9CA3AF, border: 1px solid #2A2A3A
  - 悬停: background: #2A2A3A, color: #FFFFFF
- **圆角**: 4px

#### 杠杆滑块

- **轨道**:
  - 高度: 4px
  - 背景: #2A2A3A
  - 激活部分: #06B6D4
- **滑块**:
  - 尺寸: 20px x 20px
  - 背景: #06B6D4
  - 边框: 2px solid #FFFFFF
  - 阴影: 0 2px 8px rgba(6, 182, 212, 0.4)
- **刻度标签**:
  - 位置: 1x, 5x, 10x, 20x
  - font-size: 12px, color: #6B7280
- **当前值显示**: "5x", font-size: 16px, font-weight: 600, color: #06B6D4

#### 止损/止盈输入框

- **样式**: 同价格输入框
- **图标**:
  - 止损: 带红色下箭头图标
  - 止盈: 带绿色上箭头图标

#### 预估信息区

- **背景**: #1A1A2480 (半透明)
- **内边距**: 12px
- **圆角**: 6px
- **文字**:
  - 标签: font-size: 12px, color: #9CA3AF
  - 数值: font-size: 14px, color: #FFFFFF

#### 确认按钮

- **尺寸**: 100% x 48px
- **样式**:
  - 做多: background: #22C55E, color: #FFFFFF
  - 做空: background: #EF4444, color: #FFFFFF
- **圆角**: 8px
- **悬停**: 亮度增加 10%
- **按下**: 缩放 0.98
- **文字**: "确认做多", font-size: 16px, font-weight: 600

## 6. 右侧持仓/历史区 (15%, 288px)

### 标签切换

```
┌────────────────────────┐
│ [持仓] [历史] [挂单]   │
└────────────────────────┘
```

#### 设计细节

- **高度**: 40px
- **样式**:
  - 激活: border-bottom: 2px solid #06B6D4, color: #FFFFFF
  - 未激活: color: #9CA3AF
- **字体**: font-size: 14px, font-weight: 500

### 持仓列表项

```
┌────────────────────────┐
│ BTC/USDT      多 10x   │
│ +$45.32       +2.14%   │
│ [平仓]                 │
├────────────────────────┤
│ ETH/USDT      空 5x    │
│ -$12.56       -0.87%   │
│ [平仓]                 │
└────────────────────────┘
```

#### 组件详细设计

- **背景**: #1A1A24
- **边框**: 1px solid #2A2A3A
- **圆角**: 6px
- **内边距**: 12px
- **间距**: 8px between items

#### 交易对标题

- **布局**: 交易对 + 方向 + 杠杆
- **交易对**: font-size: 14px, font-weight: 600, color: #FFFFFF
- **方向标签**:
  - 多: background: #22C55E20, color: #22C55E, padding: 2px 6px
  - 空: background: #EF444420, color: #EF4444, padding: 2px 6px
- **杠杆**: font-size: 12px, color: #9CA3AF

#### 盈亏显示

- **布局**: 盈亏金额 + 盈亏百分比
- **盈利**: color: #22C55E, 带上箭头 ↑
- **亏损**: color: #EF4444, 带下箭头 ↓
- **字体**: font-size: 16px, font-weight: 600

#### 平仓按钮

- **尺寸**: 100% x 32px
- **样式**:
  - background: #2A2A3A
  - color: #FFFFFF
  - border: 1px solid #3A3A4A
- **悬停**: background: #3A3A4A
- **圆角**: 4px

### 空状态

```
┌────────────────────────┐
│                        │
│       [图标]          │
│    暂无持仓           │
│                        │
└────────────────────────┘
```

- **图标**: 空文件夹图标, 48px, color: #6B7280
- **文字**: "暂无持仓", font-size: 14px, color: #9CA3AF
- **背景**: #1A1A24

## 7. 交互状态

### 悬停效果 (Hover)

- **按钮**: background 增加 5% opacity 的白色叠加
- **输入框**: border-color 变为 #06B6D4
- **列表项**: background 变为 #2A2A3A

### 激活状态 (Active)

- **按钮**: 缩放 0.98, 增加 10% opacity 的白色叠加
- **输入框**: border-color: #06B6D4, box-shadow: 0 0 0 3px #06B6D420

### 禁用状态 (Disabled)

- **整体**: opacity: 0.4
- **光标**: cursor: not-allowed

### 加载状态 (Loading)

- **按钮**: 显示旋转加载图标
- **列表**: 显示骨架屏
- **颜色**: #6B7280

## 8. 字体规范

### 字体族

- **主字体**: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif
- **等宽字体**: "JetBrains Mono", "Fira Code", monospace (用于价格显示)

### 字重

- **Regular**: 400 (普通文本)
- **Medium**: 500 (标签)
- **SemiBold**: 600 (标题)
- **Bold**: 700 (强调价格)

### 字号阶梯

- **XS**: 10px (辅助信息)
- **SM**: 12px (标签、次要文本)
- **Base**: 14px (正文)
- **LG**: 16px (重要数据)
- **XL**: 18px (标题)
- **2XL**: 24px (大号价格)

## 9. 间距系统

### 基础单位: 4px

- **2XS**: 4px (紧密元素)
- **XS**: 8px (相关元素)
- **SM**: 12px (组件内间距)
- **Base**: 16px (标准间距)
- **LG**: 24px (分组间距)
- **XL**: 32px (大间距)
- **2XL**: 48px (区块间距)

## 10. 圆角系统

- **XS**: 2px (小元素)
- **SM**: 4px (标签)
- **Base**: 6px (输入框)
- **LG**: 8px (按钮、卡片)
- **XL**: 12px (大卡片)
- **Full**: 9999px (圆形)

## 11. 阴影系统

```css
/* 卡片阴影 */
--shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
--shadow-base: 0 2px 4px 0 rgba(0, 0, 0, 0.1);
--shadow-md: 0 4px 8px 0 rgba(0, 0, 0, 0.15);
--shadow-lg: 0 8px 16px 0 rgba(0, 0, 0, 0.2);

/* 浮动阴影 */
--shadow-float: 0 4px 16px 0 rgba(6, 182, 212, 0.2);

/* 内阴影 */
--shadow-inset: inset 0 2px 4px 0 rgba(0, 0, 0, 0.1);
```

## 12. 动画规范

### 过渡时间

- **Fast**: 150ms (悬停、点击)
- **Base**: 250ms (面板展开)
- **Slow**: 350ms (页面切换)

### 缓动函数

- **默认**: cubic-bezier(0.4, 0, 0.2, 1) (ease-in-out)
- **进入**: cubic-bezier(0, 0, 0.2, 1) (ease-out)
- **离开**: cubic-bezier(0.4, 0, 1, 1) (ease-in)

### 常用动画

```css
/* 淡入 */
@keyframes fadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

/* 滑入 */
@keyframes slideIn {
  from {
    transform: translateY(10px);
    opacity: 0;
  }
  to {
    transform: translateY(0);
    opacity: 1;
  }
}

/* 脉冲 */
@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}
```

## 13. 响应式断点

虽然本设计主要针对桌面端，但考虑以下断点：

- **SM**: 1366px (小屏幕笔记本)
- **MD**: 1536px (标准屏幕)
- **LG**: 1920px (大屏幕，设计基准)
- **XL**: 2560px (4K 屏幕)

## 14. 无障碍规范

### 颜色对比度

- 所有文本与背景对比度 ≥ 4.5:1 (WCAG AA)
- 大文本(≥18px)对比度 ≥ 3:1

### 键盘导航

- 所有交互元素支持 Tab 键导航
- 焦点状态清晰可见 (2px outline #06B6D4)

### ARIA 标签

- 图标按钮添加 aria-label
- 输入框添加 aria-describedby (错误提示)
- 加载状态添加 aria-live="polite"

## 15. 实现建议

### 技术栈推荐

- **框架**: Next.js 15 + React 19
- **样式**: Tailwind CSS 3.x
- **图表**: TradingView Lightweight Charts
- **状态管理**: Zustand / Jotai
- **动画**: Framer Motion

### 性能优化

- 图表使用 Canvas 渲染
- 列表虚拟化 (react-window)
- WebSocket 连接复用
- 图片/SVG 懒加载

### 关键组件

1. `TradingChart` - 图表组件
2. `OrderForm` - 下单表单
3. `PositionList` - 持仓列表
4. `LeverageSlider` - 杠杆滑块
5. `MarketSelector` - 交易对选择器

---

## 16. 设计文件导出建议

### Figma 导出设置

- **格式**: PNG @2x (Retina)
- **背景**: #0A0A0F
- **命名**: f2-paper-trading.png

### 组件导出

- 导出独立组件供开发使用
- 包含不同状态 (default, hover, active, disabled)

---

**设计版本**: 1.0 **创建日期**: 2026-01-05 **设计师**: Delta Terminal Team
