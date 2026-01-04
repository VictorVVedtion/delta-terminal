/**
 * Spirit Service 配置管理
 */
import { z } from 'zod'

const envSchema = z.object({
  // 服务配置
  PORT: z.string().default('3010'),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // Redis 配置 (BullMQ)
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.string().default('6379'),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.string().default('0'),

  // Spirit 配置
  HEARTBEAT_INTERVAL: z.string().default('5000'), // 心跳间隔（毫秒）
  MARKET_SCAN_INTERVAL: z.string().default('10000'), // 市场扫描间隔
  EVENT_HISTORY_SIZE: z.string().default('100'), // 事件历史记录数

  // OpenRouter LLM 配置
  OPENROUTER_API_URL: z.string().default('https://openrouter.ai/api/v1/chat/completions'),
  OPENROUTER_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().default('anthropic/claude-3.5-sonnet'),

  // CORS
  CORS_ORIGIN: z.string().default('http://localhost:3100'),

  // 日志
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
})

const env = envSchema.parse(process.env)

export const config = {
  service: {
    port: parseInt(env.PORT, 10),
    host: env.HOST,
    nodeEnv: env.NODE_ENV,
  },
  redis: {
    host: env.REDIS_HOST,
    port: parseInt(env.REDIS_PORT, 10),
    password: env.REDIS_PASSWORD,
    db: parseInt(env.REDIS_DB, 10),
  },
  spirit: {
    heartbeatInterval: parseInt(env.HEARTBEAT_INTERVAL, 10),
    marketScanInterval: parseInt(env.MARKET_SCAN_INTERVAL, 10),
    eventHistorySize: parseInt(env.EVENT_HISTORY_SIZE, 10),
  },
  llm: {
    apiUrl: env.OPENROUTER_API_URL,
    apiKey: env.OPENROUTER_API_KEY,
    model: env.LLM_MODEL,
  },
  cors: {
    origin: env.CORS_ORIGIN.split(','),
    credentials: true,
  },
  log: {
    level: env.LOG_LEVEL,
  },
}

export type Config = typeof config
