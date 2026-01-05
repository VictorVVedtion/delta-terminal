/**
 * SoundManager - 音效管理单例
 *
 * 基于 Howler.js 的音效管理系统，提供统一的音效播放接口。
 * 支持任务完成音、错误提示音、消息通知音等场景。
 * 内置 Web Audio API 生成的合成音效作为回退。
 */

import { Howl, Howler } from 'howler'

/** 音效类型枚举 */
export type SoundType =
  | 'completion'    // AI 响应完成
  | 'error'         // 错误提示
  | 'notification'  // 新消息通知
  | 'click'         // 按钮点击
  | 'success'       // 操作成功

/** 音效配置 */
interface SoundConfig {
  src: string[]      // 音频文件路径 (支持多格式降级)
  volume?: number    // 音量 (0-1)
  preload?: boolean  // 是否预加载
}

/** 合成音配置 */
interface ToneConfig {
  frequency: number   // 频率 (Hz)
  duration: number    // 持续时间 (秒)
  type: OscillatorType // 波形类型
  volume: number      // 音量 (0-1)
  attack?: number     // 淡入时间
  decay?: number      // 淡出时间
}

/** 默认音效配置 - 使用外部音频文件 */
const DEFAULT_SOUNDS: Record<SoundType, SoundConfig> = {
  completion: {
    src: ['/sounds/completion.mp3', '/sounds/completion.ogg'],
    volume: 0.5,
    preload: true,
  },
  error: {
    src: ['/sounds/error.mp3', '/sounds/error.ogg'],
    volume: 0.6,
    preload: true,
  },
  notification: {
    src: ['/sounds/notification.mp3', '/sounds/notification.ogg'],
    volume: 0.4,
    preload: true,
  },
  click: {
    src: ['/sounds/click.mp3', '/sounds/click.ogg'],
    volume: 0.3,
    preload: false,
  },
  success: {
    src: ['/sounds/success.mp3', '/sounds/success.ogg'],
    volume: 0.5,
    preload: true,
  },
}

/** 合成音回退配置 - 使用 Web Audio API 生成 */
const FALLBACK_TONES: Record<SoundType, ToneConfig> = {
  completion: {
    frequency: 880,      // A5 音符
    duration: 0.15,
    type: 'sine',
    volume: 0.3,
    attack: 0.01,
    decay: 0.1,
  },
  error: {
    frequency: 200,      // 低沉警告音
    duration: 0.3,
    type: 'sawtooth',
    volume: 0.25,
    attack: 0.01,
    decay: 0.2,
  },
  notification: {
    frequency: 660,      // E5 音符
    duration: 0.1,
    type: 'sine',
    volume: 0.25,
    attack: 0.01,
    decay: 0.08,
  },
  click: {
    frequency: 1000,     // 短促点击音
    duration: 0.05,
    type: 'square',
    volume: 0.15,
    attack: 0.005,
    decay: 0.04,
  },
  success: {
    frequency: 523.25,   // C5 音符 (双音)
    duration: 0.2,
    type: 'sine',
    volume: 0.3,
    attack: 0.01,
    decay: 0.15,
  },
}

/**
 * SoundManager 单例类
 *
 * @example
 * ```typescript
 * const soundManager = SoundManager.getInstance()
 * soundManager.play('completion')
 * soundManager.setMuted(true)
 * ```
 */
class SoundManager {
  private static instance: SoundManager | null = null
  private sounds: Map<SoundType, Howl> = new Map()
  private audioContext: AudioContext | null = null
  private muted: boolean = false
  private volume: number = 1.0
  private initialized: boolean = false
  private useFallback: Map<SoundType, boolean> = new Map()

  private constructor() {
    // 私有构造函数，确保单例
  }

  /**
   * 获取 SoundManager 实例
   */
  static getInstance(): SoundManager {
    if (!SoundManager.instance) {
      SoundManager.instance = new SoundManager()
    }
    return SoundManager.instance
  }

  /**
   * 初始化音效系统
   * 在客户端首次需要时调用
   */
  initialize(): void {
    if (this.initialized || typeof window === 'undefined') {
      return
    }

    // 初始化 AudioContext 用于回退
    try {
      this.audioContext = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)()
    } catch (e) {
      console.warn('[SoundManager] Web Audio API not available:', e)
    }

    // 加载所有预定义音效
    Object.entries(DEFAULT_SOUNDS).forEach(([type, config]) => {
      this.registerSound(type as SoundType, config)
    })

    this.initialized = true
  }

  /**
   * 注册自定义音效
   */
  registerSound(type: SoundType, config: SoundConfig): void {
    if (typeof window === 'undefined') return

    const howl = new Howl({
      src: config.src,
      volume: (config.volume ?? 0.5) * this.volume,
      preload: config.preload ?? false,
      html5: true,
      onloaderror: () => {
        // 音频文件加载失败，标记使用回退
        this.useFallback.set(type, true)
        console.info(`[SoundManager] Using synthesized fallback for "${type}"`)
      },
    })

    this.sounds.set(type, howl)
  }

  /**
   * 使用 Web Audio API 播放合成音效
   */
  private playTone(type: SoundType): void {
    if (!this.audioContext) return

    const config = FALLBACK_TONES[type]
    if (!config) return

    // 确保 AudioContext 处于运行状态
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume()
    }

    const oscillator = this.audioContext.createOscillator()
    const gainNode = this.audioContext.createGain()
    const now = this.audioContext.currentTime

    oscillator.type = config.type
    oscillator.frequency.setValueAtTime(config.frequency, now)

    // 包络控制 (ADSR)
    const attack = config.attack ?? 0.01
    const decay = config.decay ?? config.duration * 0.8
    const peakVolume = config.volume * this.volume

    gainNode.gain.setValueAtTime(0, now)
    gainNode.gain.linearRampToValueAtTime(peakVolume, now + attack)
    gainNode.gain.linearRampToValueAtTime(0, now + attack + decay)

    oscillator.connect(gainNode)
    gainNode.connect(this.audioContext.destination)

    oscillator.start(now)
    oscillator.stop(now + config.duration)

    // 成功音：播放双音符 (C5 -> E5)
    if (type === 'success') {
      setTimeout(() => {
        if (this.muted || !this.audioContext) return
        const osc2 = this.audioContext.createOscillator()
        const gain2 = this.audioContext.createGain()
        const t = this.audioContext.currentTime

        osc2.type = 'sine'
        osc2.frequency.setValueAtTime(659.25, t) // E5
        gain2.gain.setValueAtTime(0, t)
        gain2.gain.linearRampToValueAtTime(peakVolume, t + 0.01)
        gain2.gain.linearRampToValueAtTime(0, t + 0.15)

        osc2.connect(gain2)
        gain2.connect(this.audioContext.destination)
        osc2.start(t)
        osc2.stop(t + 0.2)
      }, 100)
    }
  }

  /**
   * 播放指定类型的音效
   */
  play(type: SoundType): void {
    if (this.muted || typeof window === 'undefined') {
      return
    }

    // 确保已初始化
    if (!this.initialized) {
      this.initialize()
    }

    // 检查是否需要使用回退
    if (this.useFallback.get(type)) {
      this.playTone(type)
      return
    }

    const sound = this.sounds.get(type)
    if (sound) {
      // 尝试播放，失败时切换到回退
      sound.once('playerror', () => {
        this.useFallback.set(type, true)
        this.playTone(type)
      })
      sound.play()
    } else {
      // 没有注册的音效，使用回退
      this.playTone(type)
    }
  }

  /**
   * 停止指定类型的音效
   */
  stop(type: SoundType): void {
    const sound = this.sounds.get(type)
    if (sound) {
      sound.stop()
    }
  }

  /**
   * 停止所有音效
   */
  stopAll(): void {
    this.sounds.forEach((sound) => sound.stop())
  }

  /**
   * 设置静音状态
   */
  setMuted(muted: boolean): void {
    this.muted = muted
    Howler.mute(muted)
  }

  /**
   * 获取静音状态
   */
  isMuted(): boolean {
    return this.muted
  }

  /**
   * 切换静音状态
   */
  toggleMute(): boolean {
    this.setMuted(!this.muted)
    return this.muted
  }

  /**
   * 设置全局音量 (0-1)
   */
  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume))
    Howler.volume(this.volume)
  }

  /**
   * 获取当前音量
   */
  getVolume(): number {
    return this.volume
  }

  /**
   * 预加载所有音效
   */
  preloadAll(): void {
    if (!this.initialized) {
      this.initialize()
    }
    this.sounds.forEach((sound) => sound.load())
  }

  /**
   * 释放所有音效资源
   */
  dispose(): void {
    this.sounds.forEach((sound) => sound.unload())
    this.sounds.clear()
    this.useFallback.clear()
    if (this.audioContext) {
      this.audioContext.close()
      this.audioContext = null
    }
    this.initialized = false
  }
}

// 导出单例获取方法
export const getSoundManager = (): SoundManager => SoundManager.getInstance()

// 便捷方法：直接播放音效
export const playSound = (type: SoundType): void => {
  getSoundManager().play(type)
}

export default SoundManager
