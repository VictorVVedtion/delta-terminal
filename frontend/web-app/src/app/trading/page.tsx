'use client'

import React, { useMemo } from 'react'

import { MainLayout } from '@/components/layout/MainLayout'
import { OrderBook } from '@/components/trading/OrderBook'
import { OrderForm } from '@/components/trading/OrderForm'
import { TradeHistory } from '@/components/trading/TradeHistory'
import { TradingViewChart } from '@/components/trading/TradingViewChart'
import { useKlineData } from '@/hooks/useKlineData'
import type { Timeframe } from '@/types/market'

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

export default function TradingPage() {
  const symbol = 'BTC/USDT'

  const {
    candles,
    loading,
    timeframe,
    setTimeframe,
    currentPrice,
    change24h,
    high24h,
    low24h,
    volume24h,
  } = useKlineData(symbol, {
    initialTimeframe: '1h',
    limit: 200,
    refreshInterval: 60000,
    priceUpdateInterval: 5000,
  })

  const handleTimeframeChange = (tf: string) => {
    setTimeframe(tf as Timeframe)
  }

  const basePrice = currentPrice || 95250

  const orderBookData = useMemo(() => {
    return {
      asks: Array.from({ length: 20 }, (_, i) => {
        const amount = seededRandom(i * 31 + 7) * 2
        const price = basePrice + i * 10
        return { price, amount, total: price * amount }
      }),
      bids: Array.from({ length: 20 }, (_, i) => {
        const amount = seededRandom(i * 37 + 13) * 2
        const price = basePrice - i * 10
        return { price, amount, total: price * amount }
      }),
      spread: 10,
      spreadPercent: 0.01,
    }
  }, [basePrice])

  const tradesData = useMemo(() => {
    const baseTime = 1704326400000
    return Array.from({ length: 20 }, (_, i) => {
      const seed = i * 17 + 3
      const price = basePrice + seededRandom(seed) * 500 - 250
      const amount = seededRandom(seed + 1) * 0.5
      return {
        id: `trade-${i}`,
        timestamp: baseTime - i * 5 * 60 * 1000,
        symbol,
        side: (i % 2 === 0 ? 'buy' : 'sell') as 'buy' | 'sell',
        price,
        amount,
        total: price * amount,
        fee: price * amount * 0.001,
        status: 'completed' as const,
      }
    })
  }, [basePrice, symbol])

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">{'\u73b0\u8d27\u4ea4\u6613'}</h1>
          <p className="mt-1 text-muted-foreground">
            {'\u5b9e\u65f6\u4ea4\u6613\u4e3b\u6d41\u52a0\u5bc6\u8d27\u5e01'}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-6 lg:col-span-3">
            <TradingViewChart
              symbol={symbol}
              candles={candles}
              currentPrice={currentPrice ?? undefined}
              change24h={change24h}
              high24h={high24h}
              low24h={low24h}
              volume24h={volume24h}
              timeframe={timeframe}
              onTimeframeChange={handleTimeframeChange}
              height={400}
              showVolume={true}
              className={loading ? 'opacity-75' : ''}
            />
            <TradeHistory trades={tradesData} />
          </div>

          <div className="space-y-6 lg:col-span-1">
            <OrderBook {...orderBookData} />
            <OrderForm symbol={symbol} currentPrice={currentPrice || 95256.78} balance={10000} />
          </div>
        </div>
      </div>
    </MainLayout>
  )
}
