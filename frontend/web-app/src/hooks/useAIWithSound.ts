/**
 * useAIWithSound - AI Hook with Sound Feedback
 *
 * 包装 useAI hook，自动添加音效反馈
 * AI 响应完成时播放完成音，发生错误时播放警告音
 */

import { useCallback } from 'react'

import type { AIResponse } from '@/types/ai'

import { useAI, type UseAIOptions } from './useAI'
import { useAIResponseSound } from './useChatSound'

// Re-export all specialized hooks with sound support
export type { UseAIOptions }

/**
 * useAIWithSound - AI 调用 Hook (带音效)
 *
 * @example
 * ```tsx
 * function ChatComponent() {
 *   const { sendStream, isLoading, streamContent } = useAIWithSound({
 *     taskType: 'chat'
 *   })
 *
 *   const handleSend = async () => {
 *     await sendStream('Hello!')
 *     // 完成时自动播放音效
 *   }
 * }
 * ```
 */
export function useAIWithSound(options: UseAIOptions = {}) {
  const { onComplete, onError: onSoundError } = useAIResponseSound()

  // Wrap callbacks to include sound
  const wrappedOnSuccess = useCallback(
    (response: AIResponse) => {
      onComplete()
      options.onSuccess?.(response)
    },
    [onComplete, options]
  )

  const wrappedOnError = useCallback(
    (error: Error) => {
      onSoundError()
      options.onError?.(error)
    },
    [onSoundError, options]
  )

  // Use the original hook with wrapped callbacks
  return useAI({
    ...options,
    onSuccess: wrappedOnSuccess,
    onError: wrappedOnError,
  })
}

/**
 * 市场扫描专用 Hook (带音效)
 */
export function useMarketScanWithSound(options?: Omit<UseAIOptions, 'taskType'>) {
  return useAIWithSound({ ...options, taskType: 'scan' })
}

/**
 * 策略分析专用 Hook (带音效)
 */
export function useStrategyAnalysisWithSound(options?: Omit<UseAIOptions, 'taskType'>) {
  return useAIWithSound({ ...options, taskType: 'analysis' })
}

/**
 * 执行确认专用 Hook (带音效)
 */
export function useExecutionConfirmWithSound(options?: Omit<UseAIOptions, 'taskType'>) {
  return useAIWithSound({ ...options, taskType: 'execution' })
}

/**
 * 对话交互专用 Hook (带音效)
 */
export function useChatWithSound(options?: Omit<UseAIOptions, 'taskType'>) {
  return useAIWithSound({ ...options, taskType: 'chat' })
}

/**
 * 复杂推理专用 Hook (带音效)
 */
export function useReasoningWithSound(options?: Omit<UseAIOptions, 'taskType'>) {
  return useAIWithSound({ ...options, taskType: 'reasoning' })
}

/**
 * Agent 任务专用 Hook (带音效)
 */
export function useAgentWithSound(options?: Omit<UseAIOptions, 'taskType'>) {
  return useAIWithSound({ ...options, taskType: 'agent' })
}

export default useAIWithSound
