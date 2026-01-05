/**
 * Sound Store - 全局音效偏好设置管理
 *
 * 管理应用内所有音效的开关、音量等设置
 * 数据持久化到 localStorage
 */
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { getSoundManager, type SoundType } from '@/lib/sound/sound-manager'

// ============================================
// Types
// ============================================

/**
 * 各场景音效开关设置
 */
interface SoundSettings {
  /** AI 响应完成音 */
  completion: boolean
  /** 错误提示音 */
  error: boolean
  /** 通知提示音 */
  notification: boolean
  /** 按钮点击音 */
  click: boolean
  /** 操作成功音 */
  success: boolean
}

/**
 * Sound Store 状态接口
 */
interface SoundState {
  /** 全局音效开关 */
  enabled: boolean
  /** 全局音量 (0-1) */
  volume: number
  /** 各场景音效开关 */
  settings: SoundSettings
}

/**
 * Sound Store 操作接口
 */
interface SoundActions {
  /** 切换全局音效开关 */
  toggleEnabled: () => void
  /** 设置全局音效开关 */
  setEnabled: (enabled: boolean) => void
  /** 设置全局音量 */
  setVolume: (volume: number) => void
  /** 切换特定场景音效 */
  toggleSetting: (key: keyof SoundSettings) => void
  /** 设置特定场景音效 */
  setSetting: (key: keyof SoundSettings, value: boolean) => void
  /** 播放音效 (会检查开关状态) */
  play: (type: SoundType) => void
  /** 重置为默认设置 */
  reset: () => void
}

type SoundStore = SoundState & SoundActions

// ============================================
// Constants
// ============================================

const DEFAULT_SETTINGS: SoundSettings = {
  completion: true,
  error: true,
  notification: true,
  click: false,  // 默认关闭点击音
  success: true,
}

const DEFAULT_STATE: SoundState = {
  enabled: true,
  volume: 0.7,
  settings: DEFAULT_SETTINGS,
}

// ============================================
// Store
// ============================================

export const useSoundStore = create<SoundStore>()(
  persist(
    (set, get) => ({
      // 初始状态
      ...DEFAULT_STATE,

      // ========== 操作 ==========

      toggleEnabled: () => {
        const newEnabled = !get().enabled
        set({ enabled: newEnabled })
        // 同步到 SoundManager
        getSoundManager().setMuted(!newEnabled)
      },

      setEnabled: (enabled: boolean) => {
        set({ enabled })
        getSoundManager().setMuted(!enabled)
      },

      setVolume: (volume: number) => {
        const clampedVolume = Math.max(0, Math.min(1, volume))
        set({ volume: clampedVolume })
        getSoundManager().setVolume(clampedVolume)
      },

      toggleSetting: (key: keyof SoundSettings) =>
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: !state.settings[key],
          },
        })),

      setSetting: (key: keyof SoundSettings, value: boolean) =>
        set((state) => ({
          settings: {
            ...state.settings,
            [key]: value,
          },
        })),

      play: (type: SoundType) => {
        const { enabled, settings } = get()

        // 检查全局开关
        if (!enabled) return

        // 检查特定场景开关
        const settingKey = type as keyof SoundSettings
        if (settingKey in settings && !settings[settingKey]) return

        // 播放音效
        getSoundManager().play(type)
      },

      reset: () => {
        set(DEFAULT_STATE)
        getSoundManager().setVolume(DEFAULT_STATE.volume)
        getSoundManager().setMuted(!DEFAULT_STATE.enabled)
      },
    }),
    {
      name: 'sound-settings',
      storage: createJSONStorage(() => localStorage),
      // 在客户端 hydrate 后同步设置到 SoundManager
      onRehydrateStorage: () => (state) => {
        if (state && typeof window !== 'undefined') {
          getSoundManager().setVolume(state.volume)
          getSoundManager().setMuted(!state.enabled)
        }
      },
    }
  )
)

// ============================================
// Selectors
// ============================================

/** 获取全局音效开关状态 */
export const selectSoundEnabled = (state: SoundStore) => state.enabled

/** 获取全局音量 */
export const selectVolume = (state: SoundStore) => state.volume

/** 获取所有音效设置 */
export const selectSettings = (state: SoundStore) => state.settings

/** 获取特定场景音效开关 */
export const selectSetting = (key: keyof SoundSettings) =>
  (state: SoundStore) => state.settings[key]

// ============================================
// Convenience Hook
// ============================================

/**
 * 便捷 hook: 获取播放函数
 *
 * @example
 * ```tsx
 * const playSound = useSoundPlay()
 * playSound('completion')  // 播放完成音 (会自动检查开关)
 * ```
 */
export function useSoundPlay() {
  return useSoundStore((state) => state.play)
}

/**
 * 便捷 hook: 获取音效开关状态和切换函数
 */
export function useSoundEnabled() {
  const enabled = useSoundStore((state) => state.enabled)
  const toggle = useSoundStore((state) => state.toggleEnabled)
  return { enabled, toggle }
}

export type { SoundSettings, SoundState }
