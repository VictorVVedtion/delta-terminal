# Supabase

> [← 返回根目录](../CLAUDE.md)

## 模块信息

| 属性         | 值                                        |
| ------------ | ----------------------------------------- |
| **模块路径** | `supabase/`                               |
| **用途**     | Supabase 配置、Edge Functions、数据库迁移 |
| **技术栈**   | Supabase, Deno, PostgreSQL                |

---

## 目录结构

```
supabase/
├── functions/                    # Edge Functions
│   └── spirit-heartbeat/
│       └── index.ts              # SPIRIT 心跳函数
└── migrations/                   # 数据库迁移
    ├── 20241228_create_spirit_events.sql
    └── 20241230_create_perpetual_tables.sql
```

---

## Edge Functions

### spirit-heartbeat

- **用途**: SPIRIT 引擎心跳检测
- **触发**: 定时调用或客户端触发
- **路径**: `/functions/v1/spirit-heartbeat`

```typescript
// 调用示例
const { data } = await supabase.functions.invoke('spirit-heartbeat', {
  body: { userId: 'xxx' },
})
```

---

## 数据库迁移

### 迁移命名规范

```
YYYYMMDD_description.sql
```

### 现有迁移

| 文件                                   | 说明           |
| -------------------------------------- | -------------- |
| `20241228_create_spirit_events.sql`    | SPIRIT 事件表  |
| `20241230_create_perpetual_tables.sql` | 永续合约相关表 |

### 运行迁移

```bash
# 使用 Supabase CLI
supabase db push

# 或手动执行
psql -h <host> -U postgres -d postgres -f migrations/xxx.sql
```

---

## 本地开发

```bash
# 启动本地 Supabase
supabase start

# 部署 Edge Function
supabase functions deploy spirit-heartbeat

# 查看日志
supabase functions logs spirit-heartbeat
```

---

## 环境变量

Edge Functions 需要以下环境变量：

```bash
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=xxx
SUPABASE_SERVICE_ROLE_KEY=xxx
```

---

**最后更新**: 2025-12-31
