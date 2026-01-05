# AI Agent 沙盒执行环境调研报告

> 调研日期: 2026-01-04适用项目: Delta Terminal AI 交易终端状态: 已完成

---

## 一、调研背景

Delta Terminal 作为 AI 驱动的交易平台，AI
Agent 需要执行用户策略代码、发送交易指令。这带来关键安全问题：

1. **策略代码执行风险** - 用户生成的策略代码可能包含恶意逻辑
2. **资金安全风险** - AI Agent 有权限操作真实资金
3. **数据泄露风险** - 策略代码可能尝试访问敏感信息

本报告全面调研业界最佳实践，为 Delta Terminal 提供沙盒技术选型建议。

---

## 二、竞品沙盒架构分析

### 2.1 Claude Code (Anthropic)

**来源**: [Anthropic Engineering Blog](https://www.anthropic.com/engineering/claude-code-sandboxing)

**架构特点**:

- **双边界隔离**: 文件系统 + 网络同时隔离
- **OS 级实现**:
  - macOS: Seatbelt (Apple 沙盒配置文件)
  - Linux: Bubblewrap + seccomp BPF
- **效果**: 权限提示减少 84%
- **开源**: [sandbox-runtime](https://github.com/anthropic-experimental/sandbox-runtime)

```
┌─────────────────────────────────────────────────────┐
│                   Claude Code                        │
├─────────────────────────────────────────────────────┤
│  ┌─────────────────┐    ┌─────────────────┐        │
│  │ 文件系统隔离     │    │ 网络隔离         │        │
│  │ (Seatbelt/      │    │ (Proxy Server)  │        │
│  │  Bubblewrap)    │    │                 │        │
│  └────────┬────────┘    └────────┬────────┘        │
│           └──────────┬───────────┘                  │
│                      ▼                              │
│           ┌─────────────────────┐                  │
│           │ sandbox-runtime     │                  │
│           │ (开源, OS级隔离)     │                  │
│           └─────────────────────┘                  │
└─────────────────────────────────────────────────────┘
```

### 2.2 OpenAI Codex

**来源**: [OpenAI Codex Sandbox](https://github.com/openai/codex/blob/main/docs/sandbox.md)

**沙盒模式**: | 模式 | 说明 | |------|------| | `read-only` | 默认，只读访问 | | `workspace-write`
| 信任目录，允许工作区写入 | | `danger-full-access` | 完全访问 (需明确声明) |

**平台实现**:

- macOS: Seatbelt profile
- Linux: Docker + iptables
- Windows: AppContainer (实验性)

### 2.3 Cursor (安全警示)

**2025 年多个严重漏洞**:

- CVE-2025-54135 (CurXecute): MCP 配置篡改导致 RCE
- CVE-2025-54136 (MCPoison): MCP 信任绕过
- CVE-2025-64106: MCP 深链接处理不当 (CVSS 8.8)

**教训**: MCP 集成需要严格的信任验证机制！

---

## 三、沙盒技术方案对比

### 3.1 隔离技术对比

| 隔离级别    | 技术                | 安全性     | 启动速度 | 资源开销 | 适用场景                      |
| ----------- | ------------------- | ---------- | -------- | -------- | ----------------------------- |
| 🔒 **最高** | Firecracker microVM | ⭐⭐⭐⭐⭐ | ~125ms   | 中       | **涉及金钱/交易的高风险操作** |
| 🔐 **高**   | Kata Containers     | ⭐⭐⭐⭐⭐ | ~200ms   | 中       | 企业级多租户                  |
| 🔑 **中高** | gVisor              | ⭐⭐⭐⭐   | <100ms   | 低       | 通用代码执行                  |
| 🔓 **中**   | Docker/Containers   | ⭐⭐⭐     | <50ms    | 低       | 受信任代码                    |
| 🔓 **低**   | Browser Isolates    | ⭐⭐       | <10ms    | 极低     | 轻量级脚本                    |

### 3.2 云服务对比

| 平台                                                | 隔离技术            | 启动时间 | GPU     | 定价             | 最适合        |
| --------------------------------------------------- | ------------------- | -------- | ------- | ---------------- | ------------- |
| [E2B](https://e2b.dev/)                             | Firecracker microVM | ~150ms   | ❌      | $0.000028/CPU/s  | AI Agent 首选 |
| [Modal](https://modal.com/)                         | gVisor              | <1s      | ✅ H100 | $0.0000131/CPU/s | ML 工作负载   |
| [Daytona](https://www.daytona.io/)                  | Containers          | ~90ms    | ❌      | $0.000028/CPU/s  | 快速原型      |
| [Agent Sandbox](https://agent-sandbox.sigs.k8s.io/) | gVisor/Kata         | <1s      | ✅      | 自托管           | K8s 原生      |
| [Fly.io](https://fly.io/)                           | Firecracker         | <1s      | ❌      | $0.0000005/CPU/s | DIY 方案      |

---

## 四、Delta Terminal 推荐方案

### 4.1 安全需求分析

| 需求维度     | Delta Terminal 特点        | 影响               |
| ------------ | -------------------------- | ------------------ |
| **风险级别** | 🔴 极高 (涉及真实资金交易) | 必须最高级隔离     |
| **执行环境** | 策略代码 + 交易指令        | 需要网络访问交易所 |
| **用户类型** | 非技术交易员为主           | 无需暴露底层复杂性 |
| **部署模式** | Web 应用 + 后端服务        | 云端沙盒优先       |

### 4.2 推荐分层架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Delta Terminal                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Layer 1: 交易审批层                      │    │
│  │  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐   │    │
│  │  │ sandbox │ │ paper   │ │ live-   │ │ live-   │   │    │
│  │  │ (只读)  │ │ (模拟盘)│ │ guard   │ │ full    │   │    │
│  │  └─────────┘ └─────────┘ └─────────┘ └─────────┘   │    │
│  └─────────────────────────────────────────────────────┘    │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Layer 2: 代码执行沙盒                    │    │
│  │                                                      │    │
│  │  ┌──────────────────────────────────────────────┐   │    │
│  │  │         Docker + gVisor (MVP)                │   │    │
│  │  │         E2B / Firecracker (成熟期)           │   │    │
│  │  │  ┌────────────┐    ┌────────────┐           │   │    │
│  │  │  │ 策略代码    │    │ 回测引擎   │           │   │    │
│  │  │  │ 隔离执行    │    │ 隔离执行   │           │   │    │
│  │  │  └────────────┘    └────────────┘           │   │    │
│  │  └──────────────────────────────────────────────┘   │    │
│  └─────────────────────────────────────────────────────┘    │
│                           ▼                                  │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              Layer 3: 交易执行层                      │    │
│  │  ┌─────────────────────────────────────────────┐    │    │
│  │  │  网络隔离代理 (仅允许交易所 API 白名单)       │    │    │
│  │  └─────────────────────────────────────────────┘    │    │
│  │                        ▼                             │    │
│  │  ┌─────────────────────────────────────────────┐    │    │
│  │  │  交易所连接器 (CCXT + 风控检查)              │    │    │
│  │  └─────────────────────────────────────────────┘    │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### 4.3 实施路线图

#### Phase 1: MVP (1-2周)

```yaml
目标: 快速验证产品
技术: Docker + gVisor
成本: $0 (已有 AWS)

实现步骤:
  1. AWS 安装 gVisor runtime 2. 修改 docker-compose 使用 gVisor 3. 实现 Trading Environment Modes
  (sandbox/paper/live-guard/live-full) 4. 配置网络白名单 (仅交易所 API)
```

#### Phase 2: Beta (1-2月)

```yaml
目标: 支持实盘交易
技术: gVisor + 网络隔离代理

实现步骤:
  1. 实现 Trade Approval Policy (strict/smart/threshold/autonomous) 2. Kill Switch 紧急停止集成 3.
  MCP Server 安全审计 (防止 Cursor 类漏洞) 4. 评估 E2B 云服务
```

#### Phase 3: 成熟期 (3-6月)

```yaml
目标: 大规模多租户
技术: K8s Agent Sandbox / 自建 Firecracker

实现步骤:
  1. 迁移到 K8s Agent Sandbox (GKE 或自托管) 2. 预热池优化启动延迟 3. 合规审计日志 (MiFID II, SEC)
  4. 多区域部署
```

---

## 五、gVisor 快速部署指南 (AWS)

### 5.1 安装 gVisor

```bash
# Ubuntu/Debian
curl -fsSL https://gvisor.dev/archive.key | sudo gpg --dearmor -o /usr/share/keyrings/gvisor-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/gvisor-archive-keyring.gpg] https://storage.googleapis.com/gvisor/releases release main" | sudo tee /etc/apt/sources.list.d/gvisor.list
sudo apt-get update && sudo apt-get install -y runsc

# 配置 Docker
sudo runsc install
sudo systemctl restart docker

# 验证安装
docker run --runtime=runsc hello-world
```

### 5.2 修改 docker-compose.yml

```yaml
# docker-compose.yml
version: '3.8'

services:
  order-executor:
    build: ./trading-engine/order-executor
    runtime: runsc # 使用 gVisor 沙盒
    ports:
      - '8020:8020'
    networks:
      - trading-network
    # 网络限制 (仅允许交易所 API)
    dns:
      - 8.8.8.8
    extra_hosts:
      - 'api.binance.com:52.84.123.45' # 白名单

  exchange-connector:
    build: ./trading-engine/exchange-connector
    runtime: runsc
    ports:
      - '8021:8021'
    networks:
      - trading-network

  backtest-engine:
    build: ./data-pipeline/backtest-engine
    runtime: runsc
    ports:
      - '8010:8010'

networks:
  trading-network:
    driver: bridge
```

### 5.3 网络白名单配置

```bash
# iptables 规则 (仅允许交易所 API)
iptables -A OUTPUT -d api.binance.com -j ACCEPT
iptables -A OUTPUT -d api.okx.com -j ACCEPT
iptables -A OUTPUT -d api.hyperliquid.xyz -j ACCEPT
iptables -A OUTPUT -j DROP  # 阻止其他出站
```

---

## 六、安全检查清单

### 6.1 MVP 必须完成

- [ ] **Docker + gVisor 部署**
  - [ ] AWS 安装 runsc
  - [ ] trading-engine 服务使用 gVisor
  - [ ] 验证容器隔离

- [ ] **Trading Environment Modes**
  - [ ] sandbox: 只读模式
  - [ ] paper: 模拟盘
  - [ ] live-guard: 实盘保护
  - [ ] live-full: 完全实盘

- [ ] **网络隔离**
  - [ ] 交易所 API 白名单
  - [ ] 阻止其他出站连接

### 6.2 Beta 必须完成

- [ ] **Trade Approval Policy**
  - [ ] strict: 每笔确认
  - [ ] smart: 异常确认
  - [ ] threshold: 超阈值确认
  - [ ] autonomous: 自主执行

- [ ] **Kill Switch**
  - [ ] 紧急停止按钮
  - [ ] 自动熔断触发
  - [ ] 通知机制

### 6.3 安全最佳实践

参考
[Sandboxing for AI Agents](https://medium.com/@yessine.abdelmaksoud.03/sandboxing-for-ai-agents-2420ac69569e):

- [ ] **零信任原则**: 每个操作都需验证
- [ ] **Kill Switch**: 检测无限循环、高 CPU、过多工具调用
- [ ] **网络隔离**: 仅允许交易所 API 白名单
- [ ] **文件系统隔离**: 策略代码无法访问系统文件
- [ ] **预执行审批**: 高风险操作需用户确认
- [ ] **审计日志**: 所有 Agent 操作可追溯

---

## 七、参考资料

| 来源            | 链接                                                                                                            | 说明               |
| --------------- | --------------------------------------------------------------------------------------------------------------- | ------------------ |
| E2B             | [e2b.dev](https://e2b.dev/)                                                                                     | AI Agent 云沙盒    |
| Claude Code     | [Anthropic Blog](https://www.anthropic.com/engineering/claude-code-sandboxing)                                  | 沙盒架构设计       |
| sandbox-runtime | [GitHub](https://github.com/anthropic-experimental/sandbox-runtime)                                             | Anthropic 开源沙盒 |
| Agent Sandbox   | [agent-sandbox.sigs.k8s.io](https://agent-sandbox.sigs.k8s.io/)                                                 | K8s 官方方案       |
| OpenAI Codex    | [GitHub](https://github.com/openai/codex/blob/main/docs/sandbox.md)                                             | 沙盒文档           |
| gVisor          | [gvisor.dev](https://gvisor.dev/)                                                                               | 用户态内核         |
| Modal           | [modal.com](https://modal.com/blog/top-code-agent-sandbox-products)                                             | 沙盒对比           |
| Northflank      | [Blog](https://northflank.com/blog/secure-runtime-for-codegen-tools-microvms-sandboxing-and-execution-at-scale) | microVM 架构       |

---

**创建者**: BMad Orchestrator **创建日期**: 2026-01-04 **状态**: 已完成
