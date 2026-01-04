/**
 * GET /api/market/klines
 *
 * K 线数据 API - 从 OKX 获取历史 K 线数据
 * 支持多时间周期，带缓存机制
 *
 * @query symbol - 交易对 (如 BTC/USDT, ETH/USDT)
 * @query timeframe - 时间周期 (1m, 5m, 15m, 1h, 4h, 1d)
 * @query limit - 返回条数 (默认 200，最大 500)
 */

import { type NextRequest, NextResponse } from 'next/server'

// =============================================================================
// Types
// =============================================================================

interface Candle {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

interface KlineResponse {
  success: boolean
  data: {
    symbol: string
    timeframe: string
    candles: Candle[]
    isRealData: boolean
    timestamp: number
  }
  error?: string
}

// =============================================================================
// Cache
// =============================================================================

interface CacheEntry {
  data: Candle[]
  expiresAt: number
  isRealData: boolean
}

const cache = new Map<string, CacheEntry>()
const CACHE_TTL = 60 * 1000 // 1 分钟缓存（实时交易页面需要更新频繁）

function getCacheKey(symbol: string, timeframe: string): string {
  return `${symbol}:${timeframe}`
}

function getFromCache(key: string): CacheEntry | null {
  const entry = cache.get(key)
  if (entry && entry.expiresAt > Date.now()) {
    return entry
  }
  cache.delete(key)
  return null
}

function setCache(key: string, data: Candle[], isRealData: boolean): void {
  cache.set(key, {
    data,
    expiresAt: Date.now() + CACHE_TTL,
    isRealData,
  })
}

// =============================================================================
// OKX API
// =============================================================================

const OKX_CANDLES_URL = 'https://www.okx.com/api/v5/market/candles'

/**
 * 将交易对转换为 OKX 格式 (BTC/USDT -> BTC-USDT)
 */
function toOkxInstId(symbol: string): string {
  return symbol.replace('/', '-').toUpperCase()
}

/**
 * 将时间周期转换为 OKX 格式
 */
function toOkxBar(timeframe: string): string {
  const map: Record<string, string> = {
    '1m': '1m',
    '5m': '5m',
    '15m': '15m',
    '30m': '30m',
    '1h': '1H',
    '4h': '4H',
    '1d': '1D',
    '1w': '1W',
  }
  return map[timeframe] || '1H'
}

/**
 * 从 OKX 获取 K 线数据
 */
async function fetchOkxKlines(
  symbol: string,
  timeframe: string,
  limit: number
): Promise<{ candles: Candle[]; isRealData: boolean }> {
  const instId = toOkxInstId(symbol)
  const bar = toOkxBar(timeframe)

  const url = new URL(OKX_CANDLES_URL)
  url.searchParams.set('instId', instId)
  url.searchParams.set('bar', bar)
  url.searchParams.set('limit', Math.min(limit, 300).toString()) // OKX 最多返回 300 条

  console.log(`[Klines API] Fetching ${instId} ${bar} from OKX...`)

  try {
    const response = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      next: { revalidate: 60 }, // Next.js 缓存 60 秒
    })

    if (!response.ok) {
      console.error(`[Klines API] OKX HTTP error: ${response.status}`)
      return { candles: [], isRealData: false }
    }

    const result = await response.json()

    if (result.code !== '0') {
      console.error(`[Klines API] OKX API error: ${result.code} ${result.msg}`)
      return { candles: [], isRealData: false }
    }

    if (!Array.isArray(result.data) || result.data.length === 0) {
      console.warn(`[Klines API] No data returned for ${instId}`)
      return { candles: [], isRealData: false }
    }

    // OKX 返回格式: [timestamp, open, high, low, close, volume, ...]
    const candles: Candle[] = result.data.map((kline: string[]) => ({
      timestamp: parseInt(kline[0]),
      open: parseFloat(kline[1]),
      high: parseFloat(kline[2]),
      low: parseFloat(kline[3]),
      close: parseFloat(kline[4]),
      volume: parseFloat(kline[5]),
    }))

    // OKX 返回最新的在前，需要反转为时间正序
    candles.reverse()

    console.log(`[Klines API] Got ${candles.length} candles for ${instId}`)

    return { candles, isRealData: true }
  } catch (error) {
    console.error(`[Klines API] Fetch error:`, error)
    return { candles: [], isRealData: false }
  }
}

// =============================================================================
// Mock Data (Fallback)
// =============================================================================

/**
 * 根据交易对获取合理的价格范围
 */
function getPriceRangeForSymbol(symbol: string): { base: number; volatility: number } {
  const symbolLower = symbol.toLowerCase()

  if (symbolLower.includes('btc')) {
    return { base: 95000, volatility: 0.015 }
  }
  if (symbolLower.includes('eth')) {
    return { base: 3400, volatility: 0.02 }
  }
  if (symbolLower.includes('sol')) {
    return { base: 190, volatility: 0.03 }
  }
  if (symbolLower.includes('bnb')) {
    return { base: 700, volatility: 0.02 }
  }
  if (symbolLower.includes('xrp')) {
    return { base: 2.2, volatility: 0.03 }
  }
  if (symbolLower.includes('doge')) {
    return { base: 0.32, volatility: 0.04 }
  }

  return { base: 100, volatility: 0.02 }
}

/**
 * 获取时间周期的毫秒数
 */
function getIntervalMs(timeframe: string): number {
  const map: Record<string, number> = {
    '1m': 60 * 1000,
    '5m': 5 * 60 * 1000,
    '15m': 15 * 60 * 1000,
    '30m': 30 * 60 * 1000,
    '1h': 60 * 60 * 1000,
    '4h': 4 * 60 * 60 * 1000,
    '1d': 24 * 60 * 60 * 1000,
    '1w': 7 * 24 * 60 * 60 * 1000,
  }
  return map[timeframe] || 60 * 60 * 1000
}

/**
 * 生成模拟 K 线数据（降级方案）
 */
function generateMockCandles(symbol: string, timeframe: string, limit: number): Candle[] {
  const candles: Candle[] = []
  const intervalMs = getIntervalMs(timeframe)
  const { base, volatility } = getPriceRangeForSymbol(symbol)

  const endTime = Date.now()
  const startTime = endTime - intervalMs * limit

  let price = base * (0.95 + Math.random() * 0.1)
  let time = startTime

  while (time <= endTime && candles.length < limit) {
    const open = price
    const change = (Math.random() - 0.48) * price * volatility
    const high = Math.max(open, open + change) + Math.random() * price * volatility * 0.3
    const low = Math.min(open, open + change) - Math.random() * price * volatility * 0.3
    const close = open + change
    price = close

    candles.push({
      timestamp: time,
      open,
      high,
      low,
      close,
      volume: Math.random() * 1000000 + 500000,
    })

    time += intervalMs
  }

  return candles
}

// =============================================================================
// API Handler
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse<KlineResponse>> {
  const { searchParams } = new URL(request.url)

  const symbol = searchParams.get('symbol') || 'BTC/USDT'
  const timeframe = searchParams.get('timeframe') || '1h'
  const limit = Math.min(parseInt(searchParams.get('limit') || '200'), 500)

  // Check cache first
  const cacheKey = getCacheKey(symbol, timeframe)
  const cached = getFromCache(cacheKey)

  if (cached) {
    console.log(`[Klines API] Cache hit for ${cacheKey}`)
    return NextResponse.json({
      success: true,
      data: {
        symbol,
        timeframe,
        candles: cached.data.slice(-limit),
        isRealData: cached.isRealData,
        timestamp: Date.now(),
      },
    })
  }

  // Fetch from OKX
  const { candles, isRealData } = await fetchOkxKlines(symbol, timeframe, limit)

  // If no real data, use mock
  let finalCandles = candles
  let finalIsRealData = isRealData

  if (candles.length === 0) {
    console.warn(`[Klines API] Using mock data for ${symbol}`)
    finalCandles = generateMockCandles(symbol, timeframe, limit)
    finalIsRealData = false
  }

  // Cache the result
  setCache(cacheKey, finalCandles, finalIsRealData)

  return NextResponse.json({
    success: true,
    data: {
      symbol,
      timeframe,
      candles: finalCandles.slice(-limit),
      isRealData: finalIsRealData,
      timestamp: Date.now(),
    },
  })
}
