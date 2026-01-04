export interface Candle {
  timestamp: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface KlineData {
  symbol: string
  timeframe: string
  candles: Candle[]
  isRealData: boolean
  timestamp: number
}

export interface KlineResponse {
  success: boolean
  data: KlineData
  error?: string
}

export interface TickerData {
  symbol: string
  price: number
  change24h: number
  high24h: number
  low24h: number
  volume24h: number
  timestamp: number
}

export type Timeframe = '1m' | '5m' | '15m' | '30m' | '1h' | '4h' | '1d' | '1w'

export const TIMEFRAMES: { value: Timeframe; label: string }[] = [
  { value: '1m', label: '1\u5206' },
  { value: '5m', label: '5\u5206' },
  { value: '15m', label: '15\u5206' },
  { value: '1h', label: '1\u65f6' },
  { value: '4h', label: '4\u65f6' },
  { value: '1d', label: '1\u65e5' },
]
