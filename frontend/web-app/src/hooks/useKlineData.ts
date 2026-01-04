'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { getAssetPrice } from '@/lib/hyperliquid'
import type { Candle, KlineResponse, Timeframe } from '@/types/market'

interface UseKlineDataOptions {
  initialTimeframe?: Timeframe
  limit?: number
  refreshInterval?: number
  priceUpdateInterval?: number
}

interface UseKlineDataReturn {
  candles: Candle[]
  loading: boolean
  error: string | null
  timeframe: Timeframe
  setTimeframe: (tf: Timeframe) => void
  currentPrice: number | null
  change24h: number
  high24h: number
  low24h: number
  volume24h: number
  isRealData: boolean
  refresh: () => Promise<void>
}

export function useKlineData(
  symbol: string,
  options: UseKlineDataOptions = {}
): UseKlineDataReturn {
  const {
    initialTimeframe = '1h',
    limit = 200,
    refreshInterval = 60000,
    priceUpdateInterval = 5000,
  } = options

  const [candles, setCandles] = useState<Candle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timeframe, setTimeframe] = useState<Timeframe>(initialTimeframe)
  const [currentPrice, setCurrentPrice] = useState<number | null>(null)
  const [isRealData, setIsRealData] = useState(false)

  const refreshIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const priceIntervalRef = useRef<NodeJS.Timeout | null>(null)

  const fetchKlines = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch(
        `/api/market/klines?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}&limit=${limit}`
      )

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const result: KlineResponse = await response.json()

      if (!result.success) {
        throw new Error(result.error || 'Failed to fetch klines')
      }

      setCandles(result.data.candles)
      setIsRealData(result.data.isRealData)

      if (result.data.candles.length > 0) {
        const lastCandle = result.data.candles[result.data.candles.length - 1]
        setCurrentPrice(lastCandle.close)
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      setError(message)
      console.error('[useKlineData] Fetch error:', message)
    } finally {
      setLoading(false)
    }
  }, [symbol, timeframe, limit])

  const updatePrice = useCallback(async () => {
    try {
      const baseSymbol = symbol.split('/')[0]
      const priceData = await getAssetPrice(baseSymbol)

      if (priceData) {
        setCurrentPrice(priceData.price)

        setCandles((prev) => {
          if (prev.length === 0) return prev

          const updated = [...prev]
          const lastCandle = { ...updated[updated.length - 1] }

          lastCandle.close = priceData.price
          lastCandle.high = Math.max(lastCandle.high, priceData.price)
          lastCandle.low = Math.min(lastCandle.low, priceData.price)

          updated[updated.length - 1] = lastCandle
          return updated
        })
      }
    } catch (err) {
      console.debug('[useKlineData] Price update failed:', err)
    }
  }, [symbol])

  useEffect(() => {
    void fetchKlines()

    refreshIntervalRef.current = setInterval(() => {
      void fetchKlines()
    }, refreshInterval)

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current)
      }
    }
  }, [fetchKlines, refreshInterval])

  useEffect(() => {
    priceIntervalRef.current = setInterval(() => {
      void updatePrice()
    }, priceUpdateInterval)

    return () => {
      if (priceIntervalRef.current) {
        clearInterval(priceIntervalRef.current)
      }
    }
  }, [updatePrice, priceUpdateInterval])

  const calculate24hStats = useCallback(() => {
    if (candles.length === 0) {
      return { change24h: 0, high24h: 0, low24h: 0, volume24h: 0 }
    }

    const now = Date.now()
    const oneDayAgo = now - 24 * 60 * 60 * 1000

    const last24hCandles = candles.filter((c) => c.timestamp >= oneDayAgo)

    if (last24hCandles.length === 0) {
      const lastCandle = candles[candles.length - 1]
      return {
        change24h: 0,
        high24h: lastCandle.high,
        low24h: lastCandle.low,
        volume24h: lastCandle.volume,
      }
    }

    const firstPrice = last24hCandles[0].open
    const lastPrice = last24hCandles[last24hCandles.length - 1].close
    const change24h = firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0

    const high24h = Math.max(...last24hCandles.map((c) => c.high))
    const low24h = Math.min(...last24hCandles.map((c) => c.low))
    const volume24h = last24hCandles.reduce((sum, c) => sum + c.volume * c.close, 0)

    return { change24h, high24h, low24h, volume24h }
  }, [candles])

  const stats = calculate24hStats()

  return {
    candles,
    loading,
    error,
    timeframe,
    setTimeframe,
    currentPrice,
    change24h: stats.change24h,
    high24h: stats.high24h,
    low24h: stats.low24h,
    volume24h: stats.volume24h,
    isRealData,
    refresh: fetchKlines,
  }
}

export default useKlineData
