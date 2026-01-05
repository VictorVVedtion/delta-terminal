# OpenCode 产品细节学习笔记

> Delta Terminal 借鉴 OpenCode 客户端的 UI/UX 细节，提升用户体验。
>
> **最后更新**: 2026-01-04 **深度分析报告**:
> [deep-product-analysis-2026Q1.md](../analysis/deep-product-analysis-2026Q1.md)

---

## 一、已识别的产品细节

### 1. 聊天界面

| 功能         | OpenCode 实现                | Delta Terminal 对标                |
| ------------ | ---------------------------- | ---------------------------------- |
| **消息滑条** | 聊天记录平滑滚动，有惯性效果 | ⏳ P1 待实现 (建议 react-virtuoso) |
| **消息气泡** | 区分用户/AI 消息，带时间戳   | ✅ 已有基础                        |
| **代码高亮** | 代码块语法高亮 + 复制按钮    | ✅ 已实现                          |
| **流式输出** | 打字机效果，逐字显示         | ✅ SSE 已实现                      |

### 2. 音效反馈

| 功能           | OpenCode 实现         | Delta Terminal 对标    |
| -------------- | --------------------- | ---------------------- |
| **任务完成音** | 打字机声音 / 叮咚提示 | ✅ 已实现 (2026-01-04) |
| **错误提示音** | 错误时的警示音        | ✅ 已实现 (2026-01-04) |
| **消息提示音** | 新消息到达提示        | ✅ 已实现 (2026-01-04) |

**实现详情**:

- `src/lib/sound/sound-manager.ts` - SoundManager 单例 (Howler.js + Web Audio API 回退)
- `src/store/sound.ts` - 音效设置 Zustand Store (localStorage 持久化)
- `src/hooks/useChatSound.ts` - 聊天场景音效 Hook
- `src/hooks/useAIWithSound.ts` - AI 响应音效包装 Hook

### 3. 进度与状态

| 功能         | OpenCode 实现                                  | Delta Terminal 对标                      |
| ------------ | ---------------------------------------------- | ---------------------------------------- |
| **计划面板** | 可视化任务进度 (pending/in_progress/completed) | ✅ Todo 系统                             |
| **沙盒状态** | 显示当前权限模式                               | ⏳ P0 待实现 → Trading Environment Modes |
| **审批流程** | 命令执行前确认                                 | ⏳ P0 待实现 → Trade Approval Policy     |

### 4. 编辑器集成

| 功能            | OpenCode 实现      | Delta Terminal 对标 |
| --------------- | ------------------ | ------------------- |
| **apply_patch** | Diff 格式文件编辑  | N/A (Web 应用)      |
| **文件链接**    | 点击路径跳转编辑器 | ❌ P3 低优先级      |
| **行号引用**    | `file.ts:42` 格式  | ❌ P3 低优先级      |

---

## 二、概念迁移方案

### 2.1 沙盒模式 → Trading Environment Modes

```
OpenCode                      Delta Terminal
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
read-only          →    sandbox (沙盒模式)
workspace-write    →    paper (模拟盘)
danger-full-access →    live-guard (实盘保护)
                   →    live-full (完全实盘)
```

### 2.2 审批策略 → Trade Approval Policy

```
OpenCode                      Delta Terminal
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
untrusted          →    strict (严格模式)
on-failure         →    smart (智能模式)
on-request         →    threshold (阈值模式)
never              →    autonomous (自主模式)
```

详见:
[深度分析报告 - 交易安全机制](../analysis/deep-product-analysis-2026Q1.md#三交易安全机制深度分析)

---

## 三、实现状态清单

### ✅ 已完成

- [x] 音效反馈系统 (任务完成、错误提示、消息通知)
- [x] 音效可配置开关 (设置页面)
- [x] 音效音量调节
- [x] 各场景音效独立开关

### ⏳ 待实现 (按优先级)

#### P0 - 安全核心

- [ ] Trading Environment Modes (交易环境模式)
- [ ] Trade Approval Policy (交易审批策略)

#### P1 - 体验优化

- [ ] 消息滚动优化 (惯性、锚定、虚拟滚动)
- [ ] Canvas 切换动画统一

#### P2 - 功能增强

- [ ] 代码块增强 (行号、折叠)
- [ ] 进度可视化改进

#### P3 - 低优先级

- [ ] 文件路径点击跳转

---

## 四、沙盒技术选型 🆕

> 基于 2026-01-04 全面调研，参考 Claude Code、OpenCode、E2B、K8s Agent Sandbox 等方案

### 4.1 技术方案对比

| 方案                  | 隔离技术            | 安全级别   | 启动时间 | 成本    | 适合阶段 |
| --------------------- | ------------------- | ---------- | -------- | ------- | -------- |
| **Docker + gVisor**   | 用户态内核          | ⭐⭐⭐⭐   | <1s      | $0      | MVP ✅   |
| **E2B 云服务**        | Firecracker microVM | ⭐⭐⭐⭐⭐ | ~150ms   | $150/月 | 增长期   |
| **K8s Agent Sandbox** | gVisor/Kata         | ⭐⭐⭐⭐⭐ | <1s      | 自托管  | 成熟期   |
| **自建 Firecracker**  | microVM             | ⭐⭐⭐⭐⭐ | ~125ms   | 自托管  | 企业级   |

### 4.2 推荐实施路线 (Delta Terminal)

```
Phase 1: MVP (立即)
├── Docker + gVisor 部署
├── 网络白名单 (仅交易所 API)
└── Trading Environment Modes UI

Phase 2: Beta (1-2 月)
├── Trade Approval Policy
├── Kill Switch 集成
└── 评估 E2B 云服务

Phase 3: 成熟期 (3-6 月)
├── K8s Agent Sandbox 或 自建 Firecracker
├── AI 策略代码隔离执行
└── 合规审计日志
```

### 4.3 gVisor 快速部署 (AWS)

```bash
# 1. 安装 gVisor
curl -fsSL https://gvisor.dev/archive.key | sudo gpg --dearmor -o /usr/share/keyrings/gvisor-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/gvisor-archive-keyring.gpg] https://storage.googleapis.com/gvisor/releases release main" | sudo tee /etc/apt/sources.list.d/gvisor.list
sudo apt-get update && sudo apt-get install -y runsc

# 2. 配置 Docker
sudo runsc install
sudo systemctl restart docker

# 3. 使用沙盒运行服务
docker run --runtime=runsc trading-engine
```

### 4.4 参考资料

| 来源          | 链接                                                                           | 说明            |
| ------------- | ------------------------------------------------------------------------------ | --------------- |
| E2B           | [e2b.dev](https://e2b.dev/)                                                    | AI Agent 云沙盒 |
| Claude Code   | [Anthropic Blog](https://www.anthropic.com/engineering/claude-code-sandboxing) | 沙盒架构设计    |
| Agent Sandbox | [agent-sandbox.sigs.k8s.io](https://agent-sandbox.sigs.k8s.io/)                | K8s 官方方案    |
| OpenAI Codex  | [GitHub](https://github.com/openai/codex/blob/main/docs/sandbox.md)            | 沙盒文档        |
| gVisor        | [gvisor.dev](https://gvisor.dev/)                                              | 用户态内核      |

---

## 五、OpenCode 技术实现参考

### 指令文档位置

```
/Users/victor/.opencode/cache/
├── gpt-5.2-instructions.md  (118 行)
└── gpt-5.1-instructions.md  (369 行)
```

### 核心概念

1. **沙盒模式** - read-only / workspace-write / danger-full-access
2. **审批策略** - untrusted / on-failure / on-request / never
3. **AGENTS.md** - 目录级 AI 行为指导
4. **Plan 工具** - 任务分解与进度追踪

---

## 六、相关文档

| 文档                                                              | 说明           |
| ----------------------------------------------------------------- | -------------- |
| [深度分析报告](../analysis/deep-product-analysis-2026Q1.md)       | 🆕 2026Q1 分析 |
| [原型 v3](./original-specs/delta-terminal-v3-complete.html)       | 最新交互原型   |
| [RiverBit 设计系统](./original-specs/riverbit-design-system.html) | CSS 变量定义   |
| [PRD v4](./original-specs/Delta-Terminal-2.0-PRD-v4-Full.docx)    | 完整产品需求   |
| [UI 设计规范](../design/UI设计规范.md)                            | 设计规范文档   |

---

**维护者**: Delta Terminal 开发团队 **更新记录**:

- 2026-01-04: 新增沙盒技术选型章节，完成 AI Agent 执行环境全面调研
- 2026-01-04: 完成音效系统实现，新增概念迁移方案，关联深度分析报告
