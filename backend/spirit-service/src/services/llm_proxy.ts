/**
 * Spirit LLM Analyzer - AI 分析代理
 * 从 strategy-service 迁移，未来将对接真实 LLM API
 */
import type { FastifyBaseLogger } from 'fastify'
import type { MarketSignal } from './engine.js'
import { config } from '../config/index.js'

/**
 * LLM 分析结果
 */
export interface LLMAnalysisResult {
  sentiment: 'bullish' | 'bearish' | 'neutral'
  confidence: number
  reasoning: string
  suggestedAction: 'buy' | 'sell' | 'hold'
  riskLevel: 'low' | 'medium' | 'high'
}

/**
 * LLM 分析器
 * 当规则引擎无法明确判断时，调用 LLM 进行深度分析
 */
export class LLMAnalyzer {
  private logger?: FastifyBaseLogger
  private apiUrl: string
  private apiKey?: string
  private model: string

  constructor(logger?: FastifyBaseLogger) {
    this.logger = logger
    this.apiUrl = config.llm.apiUrl
    this.apiKey = config.llm.apiKey
    this.model = config.llm.model
  }

  /**
   * 分析市场信号
   * TODO: 对接真实 LLM API (Claude/GPT)
   */
  public async analyzeSignal(signal: MarketSignal): Promise<LLMAnalysisResult> {
    // 如果配置了真实 LLM API，调用它
    if (this.apiUrl && this.apiKey) {
      return this.callRealLLM(signal)
    }

    // 否则使用模拟分析
    return this.simulateAnalysis(signal)
  }

  /**
   * 调用真实 LLM API
   */
  private async callRealLLM(signal: MarketSignal): Promise<LLMAnalysisResult> {
    const prompt = this.buildPrompt(signal)

    try {
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
          'HTTP-Referer': 'https://delta-terminal.com',
          'X-Title': 'Delta Terminal Spirit',
        },
        body: JSON.stringify({
          model: this.model,
          max_tokens: 1024,
          temperature: 0.7,
          messages: [
            {
              role: 'system',
              content:
                'You are a professional quantitative trading analyst. Analyze market signals and provide concise trading recommendations in JSON format only.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`OpenRouter API error: ${response.status} - ${errorText}`)
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>
      }
      const content = data.choices?.[0]?.message?.content || ''

      return this.parseResponse(content)
    } catch (error) {
      this.logger?.error({ error }, 'OpenRouter API call failed, falling back to simulation')
      return this.simulateAnalysis(signal)
    }
  }

  /**
   * 构建 LLM Prompt
   */
  private buildPrompt(signal: MarketSignal): string {
    return `Analyze this market signal for ${signal.symbol}:
- Current Price: ${signal.price}
- RSI: ${signal.indicators.rsi ?? 'N/A'}
- MACD: ${signal.indicators.macd ?? 'N/A'}
- 24h Change: ${signal.indicators.change24h ?? 'N/A'}%
- Volume: ${signal.indicators.volume ?? 'N/A'}

Respond with JSON only:
{
  "sentiment": "bullish" | "bearish" | "neutral",
  "confidence": 0.0-1.0,
  "reasoning": "brief explanation",
  "suggestedAction": "buy" | "sell" | "hold",
  "riskLevel": "low" | "medium" | "high"
}`
  }

  /**
   * 解析 LLM 响应
   */
  private parseResponse(content: string): LLMAnalysisResult {
    try {
      // 尝试提取 JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
    } catch {
      this.logger?.warn('无法解析 LLM 响应，使用默认值')
    }

    return {
      sentiment: 'neutral',
      confidence: 0.5,
      reasoning: 'Unable to parse LLM response',
      suggestedAction: 'hold',
      riskLevel: 'medium',
    }
  }

  /**
   * 模拟分析（用于开发和测试）
   */
  private simulateAnalysis(signal: MarketSignal): LLMAnalysisResult {
    const rsi = signal.indicators.rsi ?? 50
    const change24h = signal.indicators.change24h ?? 0

    // 基于 RSI 和 24h 变化的简单模拟
    let sentiment: 'bullish' | 'bearish' | 'neutral' = 'neutral'
    let suggestedAction: 'buy' | 'sell' | 'hold' = 'hold'
    let confidence = 0.6
    let riskLevel: 'low' | 'medium' | 'high' = 'medium'

    if (rsi < 35) {
      sentiment = 'bullish'
      suggestedAction = 'buy'
      confidence = 0.85
    } else if (rsi > 65) {
      sentiment = 'bearish'
      suggestedAction = 'sell'
      confidence = 0.82
    } else if (rsi >= 45 && rsi <= 55) {
      sentiment = 'neutral'
      suggestedAction = 'hold'
      confidence = 0.6
    }

    // 高波动调整风险等级
    if (Math.abs(change24h) > 10) {
      riskLevel = 'high'
    } else if (Math.abs(change24h) > 5) {
      riskLevel = 'medium'
    } else {
      riskLevel = 'low'
    }

    const reasoning = this.generateReasoning(signal, sentiment, riskLevel)

    return { sentiment, confidence, reasoning, suggestedAction, riskLevel }
  }

  /**
   * 生成分析推理说明
   */
  private generateReasoning(signal: MarketSignal, sentiment: string, riskLevel: string): string {
    const { rsi, change24h, macd } = signal.indicators

    const parts: string[] = []

    if (rsi !== undefined) {
      if (rsi < 30) parts.push(`RSI ${rsi.toFixed(1)} 处于超卖区域`)
      else if (rsi > 70) parts.push(`RSI ${rsi.toFixed(1)} 处于超买区域`)
      else parts.push(`RSI ${rsi.toFixed(1)} 处于中性区域`)
    }

    if (change24h !== undefined) {
      if (Math.abs(change24h) > 10) {
        parts.push(`24h 波动 ${change24h.toFixed(2)}% 较大`)
      }
    }

    if (macd !== undefined) {
      parts.push(`MACD ${macd > 0 ? '为正' : '为负'}`)
    }

    parts.push(
      `市场情绪：${sentiment === 'bullish' ? '看涨' : sentiment === 'bearish' ? '看跌' : '中性'}`
    )
    parts.push(`风险等级：${riskLevel === 'high' ? '高' : riskLevel === 'medium' ? '中' : '低'}`)

    return parts.join('；')
  }
}
