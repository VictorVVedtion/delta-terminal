/**
 * useChatSound - 聊天场景音效 Hook
 *
 * 专为 AI 对话场景设计的音效管理 hook
 * 自动处理 AI 响应完成、错误提示等场景的音效播放
 */

import { useCallback, useRef } from 'react'

import { useSoundStore } from '@/store/sound'

/**
 * 聊天音效类型
 */
type ChatSoundType =
  | 'aiComplete'    // AI 响应完成
  | 'aiError'       // AI 响应错误
  | 'userSend'      // 用户发送消息
  | 'typing'        // 打字音效

/**
 * useChatSound hook 返回值
 */
interface UseChatSoundReturn {
  /** 播放 AI 响应完成音 */
  playComplete: () => void
  /** 播放错误提示音 */
  playError: () => void
  /** 播放用户发送消息音 */
  playSend: () => void
  /** 播放通用音效 */
  play: (type: ChatSoundType) => void
  /** 音效是否启用 */
  enabled: boolean
  /** 切换音效开关 */
  toggleEnabled: () => void
}

/**
 * 聊天音效 Hook
 *
 * @example
 * ```tsx
 * function ChatComponent() {
 *   const { playComplete, playError, enabled, toggleEnabled } = useChatSound()
 *
 *   const handleAIResponse = async () => {
 *     try {
 *       await fetchAIResponse()
 *       playComplete() // 播放完成音
 *     } catch (error) {
 *       playError() // 播放错误音
 *     }
 *   }
 *
 *   return (
 *     <div>
 *       <button onClick={toggleEnabled}>
 *         音效: {enabled ? '开' : '关'}
 *       </button>
 *     </div>
 *   )
 * }
 * ```
 */
export function useChatSound(): UseChatSoundReturn {
  const playSound = useSoundStore((state) => state.play)
  const enabled = useSoundStore((state) => state.enabled)
  const toggleEnabled = useSoundStore((state) => state.toggleEnabled)

  // 使用 ref 防止频繁触发 (去抖动)
  const lastPlayTimeRef = useRef<Record<ChatSoundType, number>>({
    aiComplete: 0,
    aiError: 0,
    userSend: 0,
    typing: 0,
  })

  // 最小播放间隔 (毫秒)
  const MIN_INTERVAL = 300

  /**
   * 播放音效 (带去抖动)
   */
  const play = useCallback((type: ChatSoundType) => {
    const now = Date.now()
    const lastTime = lastPlayTimeRef.current[type]

    // 检查是否超过最小间隔
    if (now - lastTime < MIN_INTERVAL) {
      return
    }

    lastPlayTimeRef.current[type] = now

    // 映射到 SoundManager 的音效类型
    switch (type) {
      case 'aiComplete':
        playSound('completion')
        break
      case 'aiError':
        playSound('error')
        break
      case 'userSend':
        playSound('notification')
        break
      case 'typing':
        playSound('click')
        break
    }
  }, [playSound])

  const playComplete = useCallback(() => play('aiComplete'), [play])
  const playError = useCallback(() => play('aiError'), [play])
  const playSend = useCallback(() => play('userSend'), [play])

  return {
    playComplete,
    playError,
    playSend,
    play,
    enabled,
    toggleEnabled,
  }
}

/**
 * 便捷 Hook: 仅获取 AI 响应相关音效
 *
 * @example
 * ```tsx
 * const { onComplete, onError } = useAIResponseSound()
 * // 在 AI 流式响应结束时调用
 * onComplete()
 * ```
 */
export function useAIResponseSound() {
  const { playComplete, playError } = useChatSound()

  return {
    onComplete: playComplete,
    onError: playError,
  }
}

export default useChatSound
