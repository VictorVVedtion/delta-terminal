/**
 * Whale Tracking Module
 *
 * EPIC-010: 多链鲸鱼追踪
 */

export {
  WhaleTrackingService,
  getWhaleTrackingService,
  resetWhaleTrackingService,
} from './whale-tracking.service.js'

export {
  type ChainAdapter,
  BaseChainAdapter,
  registerAdapter,
  getAdapter,
  hasAdapter,
  getRegisteredChains,
} from './chain-adapter.js'

export { SolanaAdapter } from './solana-adapter.js'

export * from './types.js'
