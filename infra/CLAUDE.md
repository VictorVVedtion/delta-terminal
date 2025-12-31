# Infrastructure

> [← 返回根目录](../CLAUDE.md)

## 模块信息

| 属性         | 值                         |
| ------------ | -------------------------- |
| **模块路径** | `infra/`                   |
| **用途**     | 监控与可观测性基础设施配置 |
| **技术栈**   | Prometheus, Grafana        |

---

## 目录结构

```
infra/
├── grafana/
│   └── provisioning/
│       ├── datasources/
│       │   └── datasources.yml    # 数据源配置
│       └── dashboards/
│           └── dashboards.yml     # 仪表盘配置
└── prometheus/
    └── prometheus.yml             # Prometheus 配置
```

---

## 组件说明

### Prometheus

- **用途**: 指标采集与存储
- **配置**: `prometheus/prometheus.yml`
- **默认端口**: 9090

### Grafana

- **用途**: 监控仪表盘可视化
- **配置**: `grafana/provisioning/`
- **默认端口**: 3000

---

## 运行方式

```bash
# 使用 Docker Compose 启动
docker-compose -f docker-compose.yml up -d prometheus grafana
```

---

## 监控目标

| 服务             | 指标类型              |
| ---------------- | --------------------- |
| Backend Services | HTTP 请求延迟、错误率 |
| Trading Engine   | 订单执行延迟、成功率  |
| Data Pipeline    | 数据采集延迟、吞吐量  |
| Redis            | 连接数、内存使用      |
| PostgreSQL       | 查询延迟、连接池      |

---

**最后更新**: 2025-12-31
