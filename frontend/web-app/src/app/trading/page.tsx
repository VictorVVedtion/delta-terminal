'use client'

import React from 'react'

import { MainLayout } from '@/components/layout/MainLayout'
import { OrderBook } from '@/components/trading/OrderBook'
import { OrderForm } from '@/components/trading/OrderForm'
import { TradeHistory } from '@/components/trading/TradeHistory'
import { TradingViewChart } from '@/components/trading/TradingViewChart'
import { useKlineData } from '@/hooks/useKlineData'
import type { Timeframe } from '@/types/market'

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

  const orderBookData = {
    asks: Array.from({ length: 20 }, (_, i) => ({
      price: (currentPrice || 95260) + i * 10,
      amount: Math.random() * 2,
      total: 0,
    })).map((order) => ({
      ...order,
      total: order.price * order.amount,
    })),
    bids: Array.from({ length: 20 }, (_, i) => ({
      price: (currentPrice || 95250) - i * 10,
      amount: Math.random() * 2,
      total: 0,
    })).map((order) => ({
      ...order,
      total: order.price * order.amount,
    })),
    spread: 10,
    spreadPercent: 0.01,
  }

  const tradesData = Array.from({ length: 20 }, (_, i) => ({
    id: `trade-${i}`,
    timestamp: Date.now() - i * 5 * 60 * 1000,
    symbol,
    side: (i % 2 === 0 ? 'buy' : 'sell') as 'buy' | 'sell',
    price: (currentPrice || 95200) + Math.random() * 500 - 250,
    amount: Math.random() * 0.5,
    total: 0,
    fee: 0,
    status: 'completed' as const,
  })).map((trade) => ({
    ...trade,
    total: trade.price * trade.amount,
    fee: trade.price * trade.amount * 0.001,
  }))

  return (
    <MainLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">\u73b0\u8d27\u4ea4\u6613</h1>
          <p className="mt-1 text-muted-foreground">
            \u5b9e\u65f6\u4ea4\u6613\u4e3b\u6d41\u52a0\u5bc6\u8d27\u5e01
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
