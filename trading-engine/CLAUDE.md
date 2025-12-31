# Trading Engine

> [← 返回根目录](../CLAUDE.md)

## 概述

`trading-engine/` 目录包含 Delta Terminal 的交易引擎服务，基于 Python + FastAPI +
CCXT 构建，负责订单执行、风险管理和交易所连接。

---

## 服务列表

| 服务                                                 | 端口 | 职责                     | 状态      |
| ---------------------------------------------------- | ---- | ------------------------ | --------- |
| [order-executor](./order-executor/CLAUDE.md)         | 8101 | 订单执行、TWAP、冰山单   | ✅ 已完成 |
| [risk-manager](./risk-manager/CLAUDE.md)             | 8102 | 风险控制、限额管理、告警 | ✅ 已完成 |
| [exchange-connector](./exchange-connector/CLAUDE.md) | 8103 | 多交易所连接、WebSocket  | ✅ 已完成 |

---

## 技术栈

- **语言**: Python 3.11
- **框架**: FastAPI
- **交易所接口**: CCXT 4.2+
- **实时通信**: WebSocket
- **缓存**: Redis 7
- **包管理**: Poetry

---

## 服务端口规范

```
8100-8199: Trading Engine (Python)
```

---

## 运行方式

```bash
# 进入服务目录
cd trading-engine/<service-name>

# 安装依赖
poetry install

# 开发模式
poetry run uvicorn src.main:app --reload --port <port>
```

---

## 支持的交易所

| 交易所  | 现货 | 合约 | WebSocket |
| ------- | ---- | ---- | --------- |
| Binance | ✅   | ✅   | ✅        |
| OKX     | ✅   | ✅   | ✅        |
| Bybit   | ✅   | ✅   | ✅        |
| Bitget  | ✅   | ✅   | 🚧        |

---

## 核心流程

```mermaid
graph LR
    A[Strategy Service] --> B[Order Executor]
    B --> C[Risk Manager]
    C --> D{风险检查}
    D -->|通过| E[Exchange Connector]
    D -->|拒绝| F[告警]
    E --> G[交易所 API]
```

---

## 安全注意事项

1. **API 密钥加密存储** - AES-256 加密
2. **IP 白名单** - 建议用户设置
3. **权限最小化** - 仅交易和读取权限
4. **请求签名** - HMAC-SHA256

---

**最后更新**: 2025-12-31
