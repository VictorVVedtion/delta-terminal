/**
 * Perpetual Tracking Module
 *
 * EPIC-010 扩展：永续合约平台追踪
 */

export {
  PerpTrackingService,
  getPerpTrackingService,
  resetPerpTrackingService,
} from './perp-tracking.service.js'

export {
  type PerpPlatformAdapter,
  BasePerpAdapter,
  registerPerpAdapter,
  getPerpAdapter,
  hasPerpAdapter,
  getRegisteredPerpPlatforms,
} from './platform-adapter.js'

export { HyperliquidAdapter } from './hyperliquid-adapter.js'

export * from './types.js'
