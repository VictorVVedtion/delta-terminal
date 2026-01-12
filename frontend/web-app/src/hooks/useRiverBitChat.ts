/**
 * useRiverBitChat Hook
 *
 * React hook for interacting with the RiverBit streaming chat API.
 * Provides a simple interface for sending messages and receiving
 * streaming responses with card support.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { SSEClient } from '@/lib/sse-client'
import type {
  ActionPayload,
  ChatContext,
  ChatStreamRequest,
  SSECardEvent,
  SSEEndEvent,
  SSEStartEvent,
  SSEStepEvent,
  SSETokenEvent,
} from '@/types/riverbit'
import { useRiverBitStore } from '@/store/riverbit'

// =============================================================================
// Types
// =============================================================================

export interface UseRiverBitChatOptions {
  /** Initial session ID for continuation */
  sessionId?: string
  /** User's wallet address */
  walletAddress?: string
  /** AI model to use */
  model?: string
  /** Interaction mode */
  mode?: 'chat' | 'agent'
  /** Base URL for the API (defaults to environment variable) */
  baseUrl?: string
  /** Callback when a card is received */
  onCard?: (card: SSECardEvent) => void
  /** Callback when stream starts */
  onStart?: (event: SSEStartEvent) => void
  /** Callback when stream ends */
  onEnd?: (event: SSEEndEvent) => void
  /** Callback for errors */
  onError?: (error: Error) => void
  /** Additional context for requests */
  context?: ChatContext
}

export interface UseRiverBitChatReturn {
  /** Send a text message */
  send: (message: string) => Promise<void>
  /** Send an action payload (card response) */
  sendAction: (action: ActionPayload) => Promise<void>
  /** Current streaming content */
  streamContent: string
  /** Whether currently streaming */
  isStreaming: boolean
  /** Current step being executed */
  currentStep: SSEStepEvent | null
  /** Pending card awaiting user response */
  pendingCard: SSECardEvent | null
  /** Current session ID */
  sessionId: string | null
  /** Error message if any */
  error: string | null
  /** Cancel the current stream */
  cancel: () => void
  /** Clear streaming content */
  clearContent: () => void
  /** Clear pending card */
  clearCard: () => void
  /** Reset all state */
  reset: () => void
}

// =============================================================================
// Hook Implementation
// =============================================================================

export function useRiverBitChat(options: UseRiverBitChatOptions = {}): UseRiverBitChatReturn {
  const {
    sessionId: initialSessionId,
    walletAddress,
    model,
    mode = 'chat',
    baseUrl = process.env.NEXT_PUBLIC_RIVERBIT_URL ?? '/api/riverbit',
    onCard,
    onStart,
    onEnd,
    onError,
    context,
  } = options

  // Local state for streaming content (for smooth updates)
  const [streamContent, setStreamContent] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [currentStep, setCurrentStep] = useState<SSEStepEvent | null>(null)
  const [pendingCard, setPendingCard] = useState<SSECardEvent | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(initialSessionId ?? null)
  const [error, setError] = useState<string | null>(null)

  // Store for persistence
  const store = useRiverBitStore()

  // SSE client ref
  const clientRef = useRef<SSEClient | null>(null)

  // Initialize SSE client
  useEffect(() => {
    clientRef.current = new SSEClient({
      baseUrl,
      onStart: (event) => {
        setSessionId(event.session_id)
        store.setSessionId(event.session_id)
        onStart?.(event)
      },
      onToken: (event: SSETokenEvent) => {
        setStreamContent((prev) => prev + event.content)
        store.appendContent(event.content)
      },
      onStep: (event) => {
        setCurrentStep(event)
        store.setStep(event)
      },
      onCard: (event) => {
        setPendingCard(event)
        store.setCard(event)
        onCard?.(event)
      },
      onEnd: (event) => {
        setIsStreaming(false)
        store.setStreaming(false)
        setCurrentStep(null)
        store.setStep(null)
        onEnd?.(event)
      },
      onError: (err) => {
        setError(err.message)
        store.setError(err.message)
        setIsStreaming(false)
        store.setStreaming(false)
        onError?.(err)
      },
    })

    // Sync with store on mount
    if (store.currentSessionId) {
      setSessionId(store.currentSessionId)
    }

    return () => {
      clientRef.current?.cancel()
    }
  }, [baseUrl, onCard, onEnd, onError, onStart, store])

  /**
   * Send a text message
   */
  const send = useCallback(
    async (message: string): Promise<void> => {
      if (!clientRef.current) {
        setError('SSE client not initialized')
        return
      }

      // Clear previous state
      setStreamContent('')
      setError(null)
      setPendingCard(null)
      setCurrentStep(null)
      setIsStreaming(true)

      // Update store
      store.setStreaming(true)
      store.setError(null)
      store.setCard(null)
      store.setStep(null)

      const request: ChatStreamRequest = {
        session_id: sessionId ?? undefined,
        input: message,
        wallet_address: walletAddress,
        model,
        mode,
        context,
      }

      await clientRef.current.chat(request)
    },
    [sessionId, walletAddress, model, mode, context, store]
  )

  /**
   * Send an action payload (response to a card)
   */
  const sendAction = useCallback(
    async (action: ActionPayload): Promise<void> => {
      if (!clientRef.current) {
        setError('SSE client not initialized')
        return
      }

      // Clear previous state
      setStreamContent('')
      setError(null)
      setCurrentStep(null)
      setIsStreaming(true)

      // Update store
      store.setStreaming(true)
      store.setError(null)
      store.setStep(null)

      const request: ChatStreamRequest = {
        session_id: sessionId ?? undefined,
        input: action,
        wallet_address: walletAddress,
        model,
        mode,
        context,
      }

      // Clear pending card after sending action
      setPendingCard(null)
      store.setCard(null)

      await clientRef.current.chat(request)
    },
    [sessionId, walletAddress, model, mode, context, store]
  )

  /**
   * Cancel the current stream
   */
  const cancel = useCallback(() => {
    clientRef.current?.cancel()
    setIsStreaming(false)
    store.setStreaming(false)
  }, [store])

  /**
   * Clear streaming content
   */
  const clearContent = useCallback(() => {
    setStreamContent('')
  }, [])

  /**
   * Clear pending card
   */
  const clearCard = useCallback(() => {
    setPendingCard(null)
    store.setCard(null)
  }, [store])

  /**
   * Reset all state
   */
  const reset = useCallback(() => {
    cancel()
    setStreamContent('')
    setError(null)
    setPendingCard(null)
    setCurrentStep(null)
    setSessionId(null)
    store.reset()
  }, [cancel, store])

  return {
    send,
    sendAction,
    streamContent,
    isStreaming,
    currentStep,
    pendingCard,
    sessionId,
    error,
    cancel,
    clearContent,
    clearCard,
    reset,
  }
}

// =============================================================================
// Default Export
// =============================================================================

export default useRiverBitChat
