/**
 * Exchange API Client - EPIC-006: 交易所账户连接
 * 连接 exchange-connector 服务
 */

const EXCHANGE_API_URL = process.env.NEXT_PUBLIC_EXCHANGE_CONNECTOR_URL || 'http://localhost:8003'

interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  code?: string
}

export interface ExchangeCredentials {
  api_key: string
  api_secret: string
  passphrase?: string
  testnet?: boolean
}

export interface SupportedExchange {
  id: string
  name: string
  countries: string[]
  has: Record<string, boolean | string>
  timeframes: string[]
  urls: Record<string, string>
}

export interface ExchangeConnection {
  exchange_id: string
  connected: boolean
  connected_at?: string
  testnet: boolean
}

export interface Balance {
  currency: string
  free: number
  used: number
  total: number
}

export interface Position {
  id: string
  symbol: string
  timestamp: number
  datetime: string
  side: 'long' | 'short'
  contracts: number
  contractSize: number
  entryPrice: number
  markPrice: number
  notional: number
  leverage: number
  collateral: number
  initialMargin: number
  maintenanceMargin: number
  unrealizedPnl: number
  percentage: number
  liquidationPrice?: number
}

export interface PingResponse {
  exchange_id: string
  connected: boolean
  last_ping?: string
}

class ExchangeApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`

    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    })

    const json: ApiResponse<T> = await response.json()

    if (!response.ok || !json.success) {
      throw new Error(json.error || `API Error: ${response.status}`)
    }

    return json.data as T
  }

  async getSupportedExchanges(): Promise<SupportedExchange[]> {
    return this.request<SupportedExchange[]>('/api/v1/exchanges/supported')
  }

  async connect(exchangeId: string, credentials: ExchangeCredentials): Promise<ExchangeConnection> {
    return this.request<ExchangeConnection>(
      `/api/v1/exchanges/connect?exchange_id=${encodeURIComponent(exchangeId)}`,
      {
        method: 'POST',
        body: JSON.stringify(credentials),
      }
    )
  }

  async disconnect(exchangeId: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(
      `/api/v1/exchanges/${encodeURIComponent(exchangeId)}`,
      { method: 'DELETE' }
    )
  }

  async ping(exchangeId: string): Promise<PingResponse> {
    return this.request<PingResponse>(`/api/v1/exchanges/${encodeURIComponent(exchangeId)}/ping`)
  }

  async getBalance(exchangeId: string): Promise<Balance[]> {
    return this.request<Balance[]>(`/api/v1/account/${encodeURIComponent(exchangeId)}/balance`)
  }

  async getPositions(exchangeId: string, symbols?: string[]): Promise<Position[]> {
    const params = symbols ? `?symbols=${symbols.map(encodeURIComponent).join(',')}` : ''
    return this.request<Position[]>(
      `/api/v1/account/${encodeURIComponent(exchangeId)}/positions${params}`
    )
  }

  async healthCheck(): Promise<{
    status: string
    version: string
    redis: boolean
  }> {
    const response = await fetch(`${this.baseUrl}/health`)
    return response.json()
  }
}

export const exchangeApi = new ExchangeApiClient(EXCHANGE_API_URL)

export const getSupportedExchanges = () => exchangeApi.getSupportedExchanges()
export const connectExchange = (exchangeId: string, credentials: ExchangeCredentials) =>
  exchangeApi.connect(exchangeId, credentials)
export const disconnectExchange = (exchangeId: string) => exchangeApi.disconnect(exchangeId)
export const pingExchange = (exchangeId: string) => exchangeApi.ping(exchangeId)
export const getExchangeBalance = (exchangeId: string) => exchangeApi.getBalance(exchangeId)
export const getExchangePositions = (exchangeId: string, symbols?: string[]) =>
  exchangeApi.getPositions(exchangeId, symbols)
