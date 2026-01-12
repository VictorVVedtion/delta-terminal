/**
 * SSE Client for RiverBit API
 *
 * A robust SSE (Server-Sent Events) client for streaming AI responses.
 * Features:
 * - Automatic reconnection with exponential backoff
 * - Event parsing and type safety
 * - Abort controller support for cancellation
 * - Error handling and recovery
 */

import type {
  ChatStreamRequest,
  ParsedSSEEvent,
  SSECardEvent,
  SSEEndEvent,
  SSEErrorEvent,
  SSEEventType,
  SSEStartEvent,
  SSEStepEvent,
  SSETokenEvent,
} from '@/types/riverbit'

// =============================================================================
// Types
// =============================================================================

export interface SSEClientOptions {
  /** Base URL for the RiverBit API */
  baseUrl: string
  /** Callback when stream starts */
  onStart?: (event: SSEStartEvent) => void
  /** Callback for each token chunk */
  onToken?: (event: SSETokenEvent) => void
  /** Callback for step notifications */
  onStep?: (event: SSEStepEvent) => void
  /** Callback for card responses */
  onCard?: (event: SSECardEvent) => void
  /** Callback when stream ends */
  onEnd?: (event: SSEEndEvent) => void
  /** Callback for errors */
  onError?: (error: Error) => void
  /** Custom headers for requests */
  headers?: Record<string, string>
  /** Connection timeout in milliseconds */
  timeout?: number
  /** Enable automatic reconnection */
  autoReconnect?: boolean
  /** Maximum reconnection attempts */
  maxReconnectAttempts?: number
  /** Base delay for exponential backoff (ms) */
  reconnectBaseDelay?: number
}

interface SSEClientState {
  isConnected: boolean
  isStreaming: boolean
  sessionId: string | null
  reconnectAttempts: number
  lastEventTime: number
}

// =============================================================================
// SSE Client Class
// =============================================================================

export class SSEClient {
  private options: Required<SSEClientOptions>
  private controller: AbortController | null = null
  private state: SSEClientState = {
    isConnected: false,
    isStreaming: false,
    sessionId: null,
    reconnectAttempts: 0,
    lastEventTime: 0,
  }

  constructor(options: SSEClientOptions) {
    this.options = {
      baseUrl: options.baseUrl,
      onStart: options.onStart ?? (() => {}),
      onToken: options.onToken ?? (() => {}),
      onStep: options.onStep ?? (() => {}),
      onCard: options.onCard ?? (() => {}),
      onEnd: options.onEnd ?? (() => {}),
      onError: options.onError ?? (() => {}),
      headers: options.headers ?? {},
      timeout: options.timeout ?? 60000,
      autoReconnect: options.autoReconnect ?? false,
      maxReconnectAttempts: options.maxReconnectAttempts ?? 3,
      reconnectBaseDelay: options.reconnectBaseDelay ?? 1000,
    }
  }

  /**
   * Send a chat request and receive streaming response
   */
  async chat(request: ChatStreamRequest): Promise<void> {
    // Cancel any existing stream
    this.cancel()

    // Create new abort controller
    this.controller = new AbortController()
    const { signal } = this.controller

    // Set up timeout
    const timeoutId = setTimeout(() => {
      this.controller?.abort()
      this.options.onError(new Error('Request timeout'))
    }, this.options.timeout)

    try {
      this.state.isStreaming = true
      this.state.reconnectAttempts = 0

      const response = await fetch(`${this.options.baseUrl}/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          ...this.options.headers,
        },
        body: JSON.stringify(request),
        signal,
      })

      clearTimeout(timeoutId)

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`HTTP ${response.status}: ${errorText}`)
      }

      if (!response.body) {
        throw new Error('Response body is empty')
      }

      this.state.isConnected = true
      await this.processStream(response.body, signal)
    } catch (error) {
      clearTimeout(timeoutId)

      if (error instanceof Error && error.name === 'AbortError') {
        // Request was cancelled - not an error
        return
      }

      this.options.onError(error instanceof Error ? error : new Error(String(error)))

      // Attempt reconnection if enabled
      if (this.options.autoReconnect && this.state.reconnectAttempts < this.options.maxReconnectAttempts) {
        await this.attemptReconnect(request)
      }
    } finally {
      this.state.isStreaming = false
      this.state.isConnected = false
    }
  }

  /**
   * Cancel the current stream
   */
  cancel(): void {
    if (this.controller) {
      this.controller.abort()
      this.controller = null
    }
    this.state.isStreaming = false
    this.state.isConnected = false
  }

  /**
   * Check if currently streaming
   */
  isStreaming(): boolean {
    return this.state.isStreaming
  }

  /**
   * Get current session ID
   */
  getSessionId(): string | null {
    return this.state.sessionId
  }

  /**
   * Update client options
   */
  updateOptions(options: Partial<SSEClientOptions>): void {
    this.options = { ...this.options, ...options }
  }

  // ===========================================================================
  // Private Methods
  // ===========================================================================

  /**
   * Process the SSE stream
   */
  private async processStream(body: ReadableStream<Uint8Array>, signal: AbortSignal): Promise<void> {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        if (signal.aborted) {
          break
        }

        const { done, value } = await reader.read()

        if (done) {
          // Process any remaining buffer
          if (buffer.trim()) {
            this.processSSEData(buffer)
          }
          break
        }

        buffer += decoder.decode(value, { stream: true })

        // Process complete SSE messages
        const messages = buffer.split('\n\n')
        buffer = messages.pop() ?? '' // Keep incomplete message in buffer

        for (const message of messages) {
          if (message.trim()) {
            this.processSSEData(message)
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }

  /**
   * Process a single SSE message
   */
  private processSSEData(data: string): void {
    const lines = data.split('\n')
    let eventType: SSEEventType = 'token'
    let eventData = ''

    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventType = line.slice(6).trim() as SSEEventType
      } else if (line.startsWith('data:')) {
        eventData = line.slice(5).trim()
      }
    }

    if (!eventData) return

    this.state.lastEventTime = Date.now()

    try {
      const parsed = this.parseEventData(eventType, eventData)
      if (parsed) {
        this.dispatchEvent(parsed)
      }
    } catch (error) {
      console.error('[SSEClient] Failed to parse event:', error, { eventType, eventData })
    }
  }

  /**
   * Parse event data based on event type
   */
  private parseEventData(type: SSEEventType, data: string): ParsedSSEEvent | null {
    const timestamp = Date.now()

    switch (type) {
      case 'start': {
        const parsed = JSON.parse(data) as SSEStartEvent
        this.state.sessionId = parsed.session_id
        return { type, data: parsed, timestamp, raw: data }
      }
      case 'token': {
        // Token events may be plain text or JSON
        try {
          const parsed = JSON.parse(data) as SSETokenEvent
          return { type, data: parsed, timestamp, raw: data }
        } catch {
          // Plain text token
          return { type, data: { content: data }, timestamp, raw: data }
        }
      }
      case 'step': {
        const parsed = JSON.parse(data) as SSEStepEvent
        return { type, data: parsed, timestamp, raw: data }
      }
      case 'card': {
        const parsed = JSON.parse(data) as SSECardEvent
        return { type, data: parsed, timestamp, raw: data }
      }
      case 'end': {
        const parsed = JSON.parse(data) as SSEEndEvent
        return { type, data: parsed, timestamp, raw: data }
      }
      case 'error': {
        const parsed = JSON.parse(data) as SSEErrorEvent
        return { type, data: parsed, timestamp, raw: data }
      }
      default:
        console.warn('[SSEClient] Unknown event type:', type)
        return null
    }
  }

  /**
   * Dispatch parsed event to appropriate callback
   */
  private dispatchEvent(event: ParsedSSEEvent): void {
    switch (event.type) {
      case 'start':
        this.options.onStart(event.data as SSEStartEvent)
        break
      case 'token':
        this.options.onToken(event.data as SSETokenEvent)
        break
      case 'step':
        this.options.onStep(event.data as SSEStepEvent)
        break
      case 'card':
        this.options.onCard(event.data as SSECardEvent)
        break
      case 'end':
        this.options.onEnd(event.data as SSEEndEvent)
        break
      case 'error':
        this.options.onError(new Error((event.data as SSEErrorEvent).message))
        break
    }
  }

  /**
   * Attempt to reconnect after failure
   */
  private async attemptReconnect(request: ChatStreamRequest): Promise<void> {
    this.state.reconnectAttempts++
    const delay = this.options.reconnectBaseDelay * Math.pow(2, this.state.reconnectAttempts - 1)

    console.log(`[SSEClient] Reconnecting in ${delay}ms (attempt ${this.state.reconnectAttempts})`)

    await new Promise((resolve) => setTimeout(resolve, delay))

    // Use session ID for continuation if available
    const reconnectRequest: ChatStreamRequest = {
      ...request,
      session_id: this.state.sessionId ?? request.session_id,
    }

    await this.chat(reconnectRequest)
  }
}

// =============================================================================
// Factory Function
// =============================================================================

/**
 * Create a new SSE client instance
 */
export function createSSEClient(options: SSEClientOptions): SSEClient {
  return new SSEClient(options)
}

// =============================================================================
// Default Export
// =============================================================================

export default SSEClient
