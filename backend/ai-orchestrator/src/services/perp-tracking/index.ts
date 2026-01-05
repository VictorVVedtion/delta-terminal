/**
 * Perpetual Tracking Module
 *
 * EPIC-010 扩展：永续合约平台追踪
 */

export { HyperliquidAdapter } from './hyperliquid-adapter.js'
export {
  getPerpTrackingService,
  PerpTrackingService,
  resetPerpTrackingService,
} from './perp-tracking.service.js'
export {
  BasePerpAdapter,
  getPerpAdapter,
  getRegisteredPerpPlatforms,
  hasPerpAdapter,
  type PerpPlatformAdapter,
  registerPerpAdapter,
} from './platform-adapter.js'
export * from './types.js'
