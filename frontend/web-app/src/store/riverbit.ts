/**
 * RiverBit Store
 *
 * Zustand store for managing RiverBit chat state.
 * Provides persistence and cross-component state sharing.
 */

import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { SSECardEvent, SSEStepEvent } from '@/types/riverbit'

// =============================================================================
// State Types
// =============================================================================

interface RiverBitState {
  /** Current session ID */
  currentSessionId: string | null
  /** Whether currently streaming */
  isStreaming: boolean
  /** Current streaming content */
  streamContent: string
  /** Current step being executed */
  currentStep: SSEStepEvent | null
  /** Pending card awaiting user response */
  pendingCard: SSECardEvent | null
  /** Error message if any */
  error: string | null
  /** Chat history for the current session */
  chatHistory: ChatMessage[]
  /** All cards received in the session */
  receivedCards: SSECardEvent[]
}

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: number
  card?: SSECardEvent
}

// =============================================================================
// Actions
// =============================================================================

interface RiverBitActions {
  /** Set the current session ID */
  setSessionId: (id: string) => void
  /** Set streaming state */
  setStreaming: (streaming: boolean) => void
  /** Append content to the stream buffer */
  appendContent: (content: string) => void
  /** Clear streaming content */
  clearContent: () => void
  /** Set the current step */
  setStep: (step: SSEStepEvent | null) => void
  /** Set the pending card */
  setCard: (card: SSECardEvent | null) => void
  /** Set error message */
  setError: (error: string | null) => void
  /** Add a message to chat history */
  addMessage: (message: Omit<ChatMessage, 'id' | 'timestamp'>) => void
  /** Commit streaming content as assistant message */
  commitStreamContent: () => void
  /** Clear chat history */
  clearHistory: () => void
  /** Reset all state */
  reset: () => void
}

// =============================================================================
// Initial State
// =============================================================================

const initialState: RiverBitState = {
  currentSessionId: null,
  isStreaming: false,
  streamContent: '',
  currentStep: null,
  pendingCard: null,
  error: null,
  chatHistory: [],
  receivedCards: [],
}

// =============================================================================
// Store
// =============================================================================

export const useRiverBitStore = create<RiverBitState & RiverBitActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      // ==================== Session Management ====================

      setSessionId: (id) => {
        set({ currentSessionId: id })
      },

      // ==================== Streaming State ====================

      setStreaming: (streaming) => {
        set({ isStreaming: streaming })
      },

      appendContent: (content) => {
        set((state) => ({
          streamContent: state.streamContent + content,
        }))
      },

      clearContent: () => {
        set({ streamContent: '' })
      },

      // ==================== Step & Card Management ====================

      setStep: (step) => {
        set({ currentStep: step })
      },

      setCard: (card) => {
        set((state) => ({
          pendingCard: card,
          receivedCards: card ? [...state.receivedCards, card] : state.receivedCards,
        }))
      },

      // ==================== Error Handling ====================

      setError: (error) => {
        set({ error })
      },

      // ==================== Chat History ====================

      addMessage: (message) => {
        const id = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        const fullMessage: ChatMessage = {
          ...message,
          id,
          timestamp: Date.now(),
        }

        set((state) => ({
          chatHistory: [...state.chatHistory, fullMessage],
        }))
      },

      commitStreamContent: () => {
        const { streamContent, pendingCard } = get()
        if (!streamContent && !pendingCard) return

        const id = `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
        const message: ChatMessage = {
          id,
          role: 'assistant',
          content: streamContent,
          timestamp: Date.now(),
          card: pendingCard ?? undefined,
        }

        set((state) => ({
          chatHistory: [...state.chatHistory, message],
          streamContent: '',
        }))
      },

      clearHistory: () => {
        set({
          chatHistory: [],
          receivedCards: [],
        })
      },

      // ==================== Reset ====================

      reset: () => {
        set(initialState)
      },
    }),
    {
      name: 'delta-riverbit-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // Only persist session and history, not transient state
        currentSessionId: state.currentSessionId,
        chatHistory: state.chatHistory,
        receivedCards: state.receivedCards,
      }),
    }
  )
)

// =============================================================================
// Selectors
// =============================================================================

/** Get current session ID */
export const selectSessionId = (state: RiverBitState) => state.currentSessionId

/** Get streaming state */
export const selectIsStreaming = (state: RiverBitState) => state.isStreaming

/** Get current stream content */
export const selectStreamContent = (state: RiverBitState) => state.streamContent

/** Get current step */
export const selectCurrentStep = (state: RiverBitState) => state.currentStep

/** Get pending card */
export const selectPendingCard = (state: RiverBitState) => state.pendingCard

/** Get error */
export const selectError = (state: RiverBitState) => state.error

/** Get chat history */
export const selectChatHistory = (state: RiverBitState) => state.chatHistory

/** Get all received cards */
export const selectReceivedCards = (state: RiverBitState) => state.receivedCards

/** Get the last assistant message */
export const selectLastAssistantMessage = (state: RiverBitState) => {
  const assistantMessages = state.chatHistory.filter((m) => m.role === 'assistant')
  return assistantMessages.length > 0 ? assistantMessages[assistantMessages.length - 1] : null
}

/** Get message count */
export const selectMessageCount = (state: RiverBitState) => state.chatHistory.length

// =============================================================================
// Default Export
// =============================================================================

export default useRiverBitStore
