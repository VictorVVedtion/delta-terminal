/**
 * Whale Tracking Module
 *
 * EPIC-010: 多链鲸鱼追踪
 */

export {
  BaseChainAdapter,
  type ChainAdapter,
  getAdapter,
  getRegisteredChains,
  hasAdapter,
  registerAdapter,
} from './chain-adapter.js'
export { SolanaAdapter } from './solana-adapter.js'
export * from './types.js'
export {
  getWhaleTrackingService,
  resetWhaleTrackingService,
  WhaleTrackingService,
} from './whale-tracking.service.js'
