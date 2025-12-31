# Story S58: 移动端策略审批

## Status

**Draft** - 待开发

---

## Story

**As a** 外出的交易策略用户,
**I want** 在手机上快速审批高风险或大额交易,
**so that** 我不错过重要交易机会，同时保持对资金安全的控制。

---

## Metadata

| 属性 | 值 |
|------|-----|
| **Priority** | P1 |
| **Epic** | Epic 6: 移动端与通知系统 |
| **Feature** | Feature 6.1: 移动端策略审批 |
| **PRD Reference** | US-6.1.1, US-6.1.2 |
| **Scene Mapping** | S58 移动端审批 (含 S64 推送通知) |
| **Estimated Points** | 13 |
| **Dependencies** | Feature 4.2 仓位管理, 推送服务基础设施 |

---

## Acceptance Criteria

### AC-1: 推送通知基础能力

```gherkin
Given 用户已在移动端登录并开启通知权限
When 策略触发需要审批的交易
Then 用户在 3 秒内收到推送通知
And 通知包含交易信息摘要（交易对、方向、数量、金额、策略名称）
And 通知显示有效期倒计时
```

### AC-2: 点击推送直达审批

```gherkin
Given 用户收到审批推送通知
When 用户点击该通知
Then 直接跳转到审批详情页面
And 页面显示完整交易信息和审批操作按钮
And 页面在 1 秒内完成加载
```

### AC-3: 快速批准/拒绝操作

```gherkin
Given 用户处于审批详情页面
When 用户点击「批准」或「拒绝」按钮
Then 系统触发生物识别验证
And 验证通过后执行对应操作
And 显示操作结果反馈（成功/失败）
And 操作完成后自动返回或关闭
```

### AC-4: 生物识别验证

```gherkin
Given 用户执行审批操作
When 系统请求生物识别验证
Then 支持指纹识别（Touch ID / Fingerprint）
And 支持面容识别（Face ID / Face Recognition）
And 验证失败 3 次后退回 PIN 码验证
And 验证超时（30秒）自动取消操作
```

### AC-5: 按金额阈值触发审批

```gherkin
Given 用户配置了审批金额阈值为 $5000
When 策略生成一笔 $6000 的交易
Then 交易进入待审批状态
And 发送推送通知给用户

Given 策略生成一笔 $3000 的交易
Then 交易自动执行，无需审批
And 不发送审批推送（可发送信息通知）
```

### AC-6: 按策略类型触发审批

```gherkin
Given 用户配置了「新策略首次交易必须审批」
When 新创建的策略首次触发交易
Then 无论金额大小，交易进入待审批状态
And 发送推送通知给用户

Given 用户配置了「高风险策略需审批」
When 标记为高风险的策略触发交易
Then 交易进入待审批状态
```

### AC-7: 按时段触发审批

```gherkin
Given 用户配置了「23:00-07:00 时段需审批」
When 策略在凌晨 2:00 触发交易
Then 交易进入待审批状态
And 发送推送通知给用户

Given 策略在下午 14:00 触发交易
And 未触发其他审批规则
Then 交易自动执行
```

### AC-8: 审批超时处理

```gherkin
Given 用户配置了超时策略为「5分钟后自动拒绝」
When 待审批交易超过 5 分钟未处理
Then 系统自动拒绝该交易
And 发送超时通知给用户
And 记录超时事件到交易日志

Given 用户配置了超时策略为「5分钟后自动批准」
When 待审批交易超过 5 分钟未处理
Then 系统自动批准并执行该交易
And 发送自动批准通知给用户
```

### AC-9: 免审白名单

```gherkin
Given 用户将策略「定投BTC」加入免审白名单
When 该策略触发任何金额的交易
Then 交易自动执行，无需审批
And 其他审批规则对此策略不生效
```

---

## Tasks / Subtasks

- [ ] **Task 1: 推送服务基础设施** (AC: 1)
  - [ ] 集成 Firebase Cloud Messaging (FCM) for Android
  - [ ] 集成 Apple Push Notification Service (APNs) for iOS
  - [ ] 创建 `push-notification-service` 后端模块
  - [ ] 实现设备 token 注册与管理 API
  - [ ] 实现推送消息模板系统

- [ ] **Task 2: 审批推送消息设计** (AC: 1, 2)
  - [ ] 定义推送消息数据结构 `ApprovalPushPayload`
  - [ ] 实现交易摘要生成逻辑
  - [ ] 支持 Deep Link 跳转到审批页面
  - [ ] 实现推送消息 TTL 和有效期管理
  - [ ] iOS/Android 推送样式适配

- [ ] **Task 3: 移动端审批页面** (AC: 2, 3)
  - [ ] 创建 `MobileApprovalPage` 组件
  - [ ] 显示交易详情（交易对、数量、金额、策略信息、信号摘要）
  - [ ] 实现「批准」「拒绝」操作按钮
  - [ ] 实现操作结果反馈 UI
  - [ ] 支持 Deep Link 参数解析

- [ ] **Task 4: 生物识别验证集成** (AC: 4)
  - [ ] 集成 React Native Biometrics / Expo LocalAuthentication
  - [ ] 实现指纹识别流程
  - [ ] 实现面容识别流程
  - [ ] 实现降级 PIN 码验证
  - [ ] 处理验证失败和超时场景

- [ ] **Task 5: 审批规则配置系统** (AC: 5, 6, 7, 9)
  - [ ] 创建 `ApprovalRulesConfig` 数据模型
  - [ ] 实现按金额阈值规则
  - [ ] 实现按策略类型规则（新策略、高风险策略）
  - [ ] 实现按时段规则（静默时段配置）
  - [ ] 实现免审白名单功能
  - [ ] 创建审批规则配置 UI 页面

- [ ] **Task 6: 审批超时处理** (AC: 8)
  - [ ] 实现审批超时检测定时任务
  - [ ] 支持「自动拒绝」超时策略
  - [ ] 支持「自动批准」超时策略
  - [ ] 支持「保持待定」超时策略
  - [ ] 发送超时通知
  - [ ] 记录超时事件日志

- [ ] **Task 7: 审批状态管理** (AC: 3, 8)
  - [ ] 创建 `PendingApproval` 数据模型
  - [ ] 实现审批队列管理
  - [ ] 实现审批状态流转（pending → approved/rejected/expired）
  - [ ] 与交易执行引擎集成
  - [ ] 实现审批结果回调机制

- [ ] **Task 8: 测试与质量保证**
  - [ ] 编写推送通知发送单元测试
  - [ ] 编写审批规则匹配单元测试
  - [ ] 编写超时处理集成测试
  - [ ] iOS/Android 设备真机测试
  - [ ] 性能测试（推送延迟 < 3秒）

---

## Dev Notes

### 技术选型

**推送服务**:
- iOS: Apple Push Notification Service (APNs)
- Android: Firebase Cloud Messaging (FCM)
- 后端封装: 使用 `node-apn` + `firebase-admin` SDK

**生物识别**:
- React Native: `react-native-biometrics`
- Expo: `expo-local-authentication`

**Deep Link 方案**:
- iOS: Universal Links
- Android: App Links
- 格式: `delta://approval/{approvalId}`

### 数据模型设计

```typescript
// 审批推送载荷
interface ApprovalPushPayload {
  type: 'APPROVAL_REQUEST';
  approvalId: string;
  strategyId: string;
  strategyName: string;
  trade: {
    symbol: string;           // "BTC/USDT"
    side: 'buy' | 'sell';
    amount: number;           // 0.5
    amountUsd: number;        // 21500
    orderType: 'market' | 'limit';
    price?: number;           // 限价单价格
  };
  signal: {
    summary: string;          // "RSI 超卖 + MACD 金叉"
    confidence: number;       // 0-100
  };
  expiresAt: string;          // ISO timestamp
  createdAt: string;
}

// 审批规则配置
interface ApprovalRulesConfig {
  enabled: boolean;
  amountThreshold: {
    enabled: boolean;
    usdAmount: number;        // 触发审批的金额阈值
  };
  strategyRules: {
    newStrategyFirstTrade: boolean;  // 新策略首次交易
    highRiskStrategy: boolean;       // 高风险策略
  };
  timeRules: {
    enabled: boolean;
    quietHoursStart: string;  // "23:00"
    quietHoursEnd: string;    // "07:00"
    timezone: string;         // "Asia/Shanghai"
  };
  timeoutPolicy: {
    timeoutMinutes: number;   // 5
    action: 'reject' | 'approve' | 'keep_pending';
  };
  whitelist: string[];        // 免审策略 ID 列表
}

// 待审批记录
interface PendingApproval {
  id: string;
  userId: string;
  strategyId: string;
  tradeRequest: TradeRequest;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  triggerRule: string;        // 触发的审批规则
  createdAt: Date;
  expiresAt: Date;
  resolvedAt?: Date;
  resolvedBy?: 'user' | 'timeout';
  biometricVerified?: boolean;
}
```

### 推送消息格式示例

**iOS (APNs)**:
```json
{
  "aps": {
    "alert": {
      "title": "需要审批：BTC/USDT 买入",
      "subtitle": "策略：趋势跟踪 v2",
      "body": "0.5 BTC ($21,500) | 5分钟内有效"
    },
    "badge": 1,
    "sound": "approval.wav",
    "category": "APPROVAL_ACTIONS",
    "mutable-content": 1
  },
  "data": {
    "approvalId": "apr_xxx",
    "deepLink": "delta://approval/apr_xxx"
  }
}
```

**Android (FCM)**:
```json
{
  "notification": {
    "title": "需要审批：BTC/USDT 买入",
    "body": "0.5 BTC ($21,500) | 策略：趋势跟踪 v2 | 5分钟内有效",
    "channel_id": "approval_channel",
    "priority": "high"
  },
  "data": {
    "type": "APPROVAL_REQUEST",
    "approvalId": "apr_xxx",
    "deepLink": "delta://approval/apr_xxx"
  }
}
```

### UI 设计参考

**审批推送通知样式**:
```
┌─────────────────────────────────────────────────┐
│ Delta Terminal                       刚刚        │
│                                                  │
│ 需要审批：BTC/USDT 大额买入                      │
│                                                  │
│ 数量：0.5 BTC ($21,500)                          │
│ 策略：趋势跟踪 v2                                │
│ 信号：RSI 超卖 + MACD 金叉                       │
│                                                  │
│ 将在 5 分钟后过期                                │
│                                                  │
│ [拒绝]  [批准]                                   │
└─────────────────────────────────────────────────┘
```

**审批详情页面**:
```
┌─────────────────────────────────────────────────┐
│ ← 返回                    交易审批               │
├─────────────────────────────────────────────────┤
│                                                  │
│  ┌───────────────────────────────────────────┐  │
│  │ BTC/USDT                              买入 │  │
│  │                                           │  │
│  │ 数量        0.5 BTC                       │  │
│  │ 预估金额    $21,500.00                    │  │
│  │ 订单类型    市价单                        │  │
│  └───────────────────────────────────────────┘  │
│                                                  │
│  策略信息                                        │
│  ├─ 名称：趋势跟踪 v2                           │
│  ├─ 触发规则：金额超过 $5,000                   │
│  └─ 信号：RSI 超卖 (28) + MACD 金叉             │
│                                                  │
│  ⏱️ 剩余时间：4:32                               │
│                                                  │
│  ┌─────────────────┐  ┌─────────────────┐       │
│  │     拒 绝       │  │     批 准       │       │
│  │    (需验证)     │  │    (需验证)     │       │
│  └─────────────────┘  └─────────────────┘       │
│                                                  │
└─────────────────────────────────────────────────┘
```

**审批规则配置页面**:
```
┌─────────────────────────────────────────────────┐
│ ← 返回                  审批规则设置             │
├─────────────────────────────────────────────────┤
│                                                  │
│ 审批规则                                [开启]   │
│                                                  │
│ ─────────────────────────────────────────────   │
│                                                  │
│ 金额阈值                                        │
│ 超过此金额的交易需要审批                        │
│ ┌─────────────────────────────────────────┐     │
│ │  $5,000                            [调整]│     │
│ └─────────────────────────────────────────┘     │
│                                                  │
│ 策略规则                                        │
│ ☑ 新策略首次交易需审批                          │
│ ☐ 高风险策略交易需审批                          │
│                                                  │
│ 时段规则                                [开启]   │
│ 以下时段内的交易需要审批                        │
│ ┌─────────────────────────────────────────┐     │
│ │  23:00 - 07:00  (Asia/Shanghai)         │     │
│ └─────────────────────────────────────────┘     │
│                                                  │
│ 超时处理                                        │
│ ○ 超时后自动拒绝                                │
│ ● 超时后自动批准                                │
│ ○ 保持待定状态                                  │
│ 超时时间：5 分钟                                │
│                                                  │
│ 免审白名单                              [管理 >] │
│ 已添加 2 个策略                                 │
│                                                  │
└─────────────────────────────────────────────────┘
```

### 文件路径

| 文件 | 路径 | 描述 |
|------|------|------|
| 推送服务 | `backend/notification-service/src/push/` | 推送通知服务模块 |
| 审批规则 | `backend/strategy-service/src/approval/` | 审批规则处理模块 |
| 移动端页面 | `frontend/mobile-app/src/screens/ApprovalScreen.tsx` | 审批详情页面 |
| 规则配置页 | `frontend/mobile-app/src/screens/ApprovalSettingsScreen.tsx` | 规则配置页面 |
| 类型定义 | `shared/common-types/src/approval.ts` | 审批相关类型 |
| API 路由 | `backend/api-gateway/src/routes/approval.ts` | 审批 API |

### 安全考虑

1. **生物识别必须验证**: 批准/拒绝操作必须通过生物识别或 PIN 码验证
2. **推送安全**: 推送消息不包含完整交易密钥，仅包含 approvalId
3. **Deep Link 验证**: 打开审批页面时验证用户身份
4. **操作幂等性**: 同一审批请求不可重复操作
5. **审计日志**: 所有审批操作记录完整审计日志

### API 端点设计

```
POST   /api/v1/approvals/device-token    # 注册设备推送 token
DELETE /api/v1/approvals/device-token    # 注销设备推送 token
GET    /api/v1/approvals/pending         # 获取待审批列表
GET    /api/v1/approvals/:id             # 获取审批详情
POST   /api/v1/approvals/:id/approve     # 批准交易
POST   /api/v1/approvals/:id/reject      # 拒绝交易
GET    /api/v1/approvals/rules           # 获取审批规则配置
PUT    /api/v1/approvals/rules           # 更新审批规则配置
GET    /api/v1/approvals/whitelist       # 获取免审白名单
PUT    /api/v1/approvals/whitelist       # 更新免审白名单
```

---

## Testing

### 测试文件位置

- 单元测试: `backend/strategy-service/src/approval/__tests__/`
- 集成测试: `backend/strategy-service/src/approval/__tests__/integration/`
- E2E 测试: `frontend/mobile-app/e2e/approval.test.ts`

### 测试框架

- 后端: Jest + Supertest
- 移动端: Detox (React Native) / Maestro
- 推送模拟: Firebase Admin SDK Test Mode

### 关键测试用例

1. **推送通知测试**
   - 验证推送消息格式正确
   - 验证推送延迟 < 3 秒
   - 验证 Deep Link 解析正确

2. **审批规则测试**
   - 金额阈值规则正确触发
   - 策略类型规则正确触发
   - 时段规则正确触发
   - 白名单策略跳过审批

3. **超时处理测试**
   - 自动拒绝策略正确执行
   - 自动批准策略正确执行
   - 超时通知正确发送

4. **生物识别测试**
   - 指纹验证成功/失败流程
   - 面容验证成功/失败流程
   - 降级 PIN 码验证流程

5. **并发测试**
   - 同一审批不可重复操作
   - 多设备同时收到推送

---

## Change Log

| Date | Version | Description | Author |
|------|---------|-------------|--------|
| 2025-12-30 | 1.0 | 初始 Story 创建，基于 PRD US-6.1.1/US-6.1.2 | PO Sarah |

---

## Dependencies

### 上游依赖

| 依赖项 | 状态 | 说明 |
|--------|------|------|
| Feature 4.2 仓位管理 | 已完成 | 提供交易金额计算 |
| 用户认证服务 | 已完成 | 提供用户身份验证 |
| 策略服务 | 已完成 | 提供策略信息查询 |

### 基础设施依赖

| 依赖项 | 状态 | 说明 |
|--------|------|------|
| Firebase 项目配置 | 待配置 | FCM 推送服务 |
| Apple Developer 账号 | 待配置 | APNs 证书 |
| 移动端 App 框架 | 待创建 | React Native / Expo |

### 下游影响

- S61 紧急通知渠道: 复用推送基础设施
- S64 推送通知: 本 Story 包含该场景

---

## Risk Assessment

| 风险 | 概率 | 影响 | 缓解措施 |
|------|------|------|---------|
| 推送延迟超过 SLA | 中 | 高 | 使用高优先级推送通道，监控延迟指标 |
| 生物识别兼容性问题 | 中 | 中 | 提供 PIN 码降级方案 |
| Deep Link 被恶意利用 | 低 | 高 | 验证用户会话，校验 approvalId 所有权 |
| 审批超时导致错失交易 | 中 | 中 | 用户可配置超时策略，默认自动拒绝更安全 |
