# AI Engine

> [← 返回根目录](../CLAUDE.md)

## 概述

`ai-engine/` 目录包含 Delta Terminal 的 AI 引擎服务，基于 Python +
FastAPI 构建，集成 LangChain 和 Anthropic Claude。

---

## 服务列表

| 服务                                                 | 端口 | 职责                                      | 状态      |
| ---------------------------------------------------- | ---- | ----------------------------------------- | --------- |
| [nlp-processor](./nlp-processor/CLAUDE.md)           | 8001 | NLP 处理、意图识别、A2UI InsightData 生成 | ✅ 已完成 |
| [strategy-generator](./strategy-generator/CLAUDE.md) | 8002 | AI 策略生成、模板系统                     | ✅ 已完成 |
| [signal-analyzer](./signal-analyzer/CLAUDE.md)       | 8003 | 技术指标计算、交易信号生成                | ✅ 已完成 |

---

## 技术栈

- **语言**: Python 3.11
- **框架**: FastAPI
- **AI**: Anthropic Claude, LangChain
- **数据处理**: Pandas, NumPy
- **包管理**: Poetry
- **日志**: structlog, loguru

---

## 服务端口规范

```
8000-8099: AI Engine (Python)
```

---

## 运行方式

```bash
# 进入服务目录
cd ai-engine/<service-name>

# 安装依赖
poetry install

# 开发模式
poetry run uvicorn src.main:app --reload --port <port>

# 或使用 Python 直接运行
poetry run python -m src.main
```

---

## 核心能力

### A2UI (Agent-to-UI) 系统

- **InsightData 生成**: 将 AI 分析结果转换为结构化数据
- **交互式参数**: Slider, Toggle, ButtonGroup 等控件
- **用户批准流程**: "AI Proposer, Human Approver"

### NLP 能力

- **意图识别**: 理解用户交易意图
- **实体提取**: 提取币种、金额、方向等
- **上下文理解**: 多轮对话支持

---

## 服务间通信

```mermaid
graph TD
    A[AI Orchestrator] --> B[NLP Processor]
    A --> C[Strategy Generator]
    B --> C
    C --> D[Signal Analyzer]
```

---

**最后更新**: 2025-12-31
