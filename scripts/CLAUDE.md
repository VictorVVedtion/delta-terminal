# Scripts

> [← 返回根目录](../CLAUDE.md)

## 模块信息

| 属性         | 值                   |
| ------------ | -------------------- |
| **模块路径** | `scripts/`           |
| **用途**     | 项目脚本与自动化工具 |

---

## 目录结构

```
scripts/
└── init-db/
    └── 01-init.sql    # 数据库初始化脚本
```

---

## 脚本说明

### init-db/

数据库初始化脚本，用于首次部署时创建必要的数据库结构。

```bash
# 使用方式
psql -h localhost -U postgres -d delta_terminal -f scripts/init-db/01-init.sql
```

---

## 添加新脚本

新脚本请按以下规范组织：

```
scripts/
├── init-db/      # 数据库初始化
├── migrate/      # 数据迁移脚本
├── deploy/       # 部署脚本
└── dev/          # 开发辅助脚本
```

---

**最后更新**: 2025-12-31
