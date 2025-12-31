import { z } from 'zod';

/**
 * K线周期
 */
export enum CandlestickInterval {
  ONE_MINUTE = '1m',
  FIVE_MINUTES = '5m',
  FIFTEEN_MINUTES = '15m',
  THIRTY_MINUTES = '30m',
  ONE_HOUR = '1h',
  FOUR_HOURS = '4h',
  ONE_DAY = '1d',
  ONE_WEEK = '1w',
  ONE_MONTH = '1M',
}

/**
 * K线数据 Schema
 */
export const CandlestickSchema = z.object({
  symbol: z.string(),
  interval: z.nativeEnum(CandlestickInterval),
  openTime: z.number(),
  open: z.number().positive(),
  high: z.number().positive(),
  low: z.number().positive(),
  close: z.number().positive(),
  volume: z.number().nonnegative(),
  closeTime: z.number(),
  trades: z.number().int().nonnegative().optional(),
});

export type Candlestick = z.infer<typeof CandlestickSchema>;

/**
 * 订单簿数据 Schema
 */
export const OrderBookSchema = z.object({
  symbol: z.string(),
  timestamp: z.number(),
  bids: z.array(
    z.tuple([
      z.number().positive(), // price
      z.number().positive(), // quantity
    ])
  ),
  asks: z.array(
    z.tuple([
      z.number().positive(), // price
      z.number().positive(), // quantity
    ])
  ),
});

export type OrderBook = z.infer<typeof OrderBookSchema>;

/**
 * Ticker 数据 Schema
 */
export const TickerSchema = z.object({
  symbol: z.string(),
  lastPrice: z.number().positive(),
  bid: z.number().positive(),
  ask: z.number().positive(),
  high24h: z.number().positive(),
  low24h: z.number().positive(),
  volume24h: z.number().nonnegative(),
  priceChange24h: z.number(),
  priceChangePercent24h: z.number(),
  timestamp: z.number(),
});

export type Ticker = z.infer<typeof TickerSchema>;

/**
 * 交易对信息 Schema
 */
export const TradingPairSchema = z.object({
  symbol: z.string(),
  baseAsset: z.string(),
  quoteAsset: z.string(),
  status: z.enum(['TRADING', 'HALTED', 'BREAK']),
  minPrice: z.number().positive().optional(),
  maxPrice: z.number().positive().optional(),
  minQuantity: z.number().positive().optional(),
  maxQuantity: z.number().positive().optional(),
  stepSize: z.number().positive().optional(),
});

export type TradingPair = z.infer<typeof TradingPairSchema>;

// =============================================================================
// WebSocket 事件类型
// =============================================================================

/**
 * 成交数据 Schema
 */
export const TradeSchema = z.object({
  symbol: z.string(),
  tradeId: z.string(),
  price: z.number().positive(),
  size: z.number().positive(),
  side: z.enum(['buy', 'sell']),
  timestamp: z.number(),
});

export type Trade = z.infer<typeof TradeSchema>;

/**
 * Ticker 更新事件
 */
export const TickerUpdateEventSchema = z.object({
  type: z.literal('tickerUpdate'),
  data: TickerSchema,
});

export type TickerUpdateEvent = z.infer<typeof TickerUpdateEventSchema>;

/**
 * 订单簿更新事件
 */
export const OrderBookUpdateEventSchema = z.object({
  type: z.literal('orderBookUpdate'),
  data: OrderBookSchema.extend({
    /** 增量更新或全量快照 */
    updateType: z.enum(['snapshot', 'delta']),
  }),
});

export type OrderBookUpdateEvent = z.infer<typeof OrderBookUpdateEventSchema>;

/**
 * 成交事件
 */
export const TradeEventSchema = z.object({
  type: z.literal('trade'),
  data: TradeSchema,
});

export type TradeEvent = z.infer<typeof TradeEventSchema>;

/**
 * K线更新事件
 */
export const CandleUpdateEventSchema = z.object({
  type: z.literal('candleUpdate'),
  data: CandlestickSchema.extend({
    /** 是否已收盘 */
    closed: z.boolean(),
  }),
});

export type CandleUpdateEvent = z.infer<typeof CandleUpdateEventSchema>;

/**
 * 所有市场数据事件类型
 */
export type MarketDataEvent =
  | TickerUpdateEvent
  | OrderBookUpdateEvent
  | TradeEvent
  | CandleUpdateEvent;
