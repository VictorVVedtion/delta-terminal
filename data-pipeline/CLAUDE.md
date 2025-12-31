# Data Pipeline

> [← 返回根目录](../CLAUDE.md)

## 概述

`data-pipeline/` 目录包含 Delta Terminal 的数据管道服务，负责市场数据采集、存储和回测分析。

---

## 服务列表

| 服务                                                       | 端口 | 职责                       | 状态      |
| ---------------------------------------------------------- | ---- | -------------------------- | --------- |
| [market-data-collector](./market-data-collector/CLAUDE.md) | 8201 | 市场数据采集、存储、订阅   | ✅ 已完成 |
| [backtest-engine](./backtest-engine/CLAUDE.md)             | 8202 | 事件驱动回测引擎、性能分析 | ✅ 已完成 |

---

## 技术栈

- **语言**: Python 3.11
- **框架**: FastAPI
- **时序数据库**: TimescaleDB
- **缓存**: Redis 7
- **数据处理**: Pandas, NumPy, Numba
- **监控**: Prometheus
- **包管理**: Poetry

---

## 服务端口规范

```
8200-8299: Data Pipeline (Python)
```

---

## 运行方式

```bash
# 进入服务目录
cd data-pipeline/<service-name>

# 安装依赖
poetry install

# 开发模式
poetry run uvicorn src.main:app --reload --port <port>
```

---

## 数据流

```mermaid
graph TD
    A[Exchange Connector] --> B[Market Data Collector]
    B --> C[Redis Cache]
    B --> D[TimescaleDB]
    D --> E[Backtest Engine]
    E --> F[Strategy Service]
```

---

## 数据模型

### OHLCV 数据 (TimescaleDB)

```sql
CREATE TABLE ohlcv (
    time        TIMESTAMPTZ NOT NULL,
    symbol      TEXT NOT NULL,
    exchange    TEXT NOT NULL,
    open        DOUBLE PRECISION,
    high        DOUBLE PRECISION,
    low         DOUBLE PRECISION,
    close       DOUBLE PRECISION,
    volume      DOUBLE PRECISION
);

-- 创建超表
SELECT create_hypertable('ohlcv', 'time');

-- 压缩策略
SELECT add_compression_policy('ohlcv', INTERVAL '7 days');

-- 数据保留策略
SELECT add_retention_policy('ohlcv', INTERVAL '1 year');
```

---

## 性能指标

| 指标         | 目标值         |
| ------------ | -------------- |
| 数据采集延迟 | < 100ms        |
| 写入吞吐     | > 10,000 点/秒 |
| 回测速度     | > 1M 事件/秒   |

---

**最后更新**: 2025-12-31
