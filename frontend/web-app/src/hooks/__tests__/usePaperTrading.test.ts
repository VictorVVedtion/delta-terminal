/**
 * usePaperTrading Hook Tests - Paper Trading Hook 单元测试
 * 覆盖账户管理、交易操作、持仓管理等核心功能
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

import { usePaperTrading, usePaperTradingByAgent, usePaperTradingAccounts } from '../usePaperTrading'
import { usePaperTradingStore } from '@/store/paperTrading'

// =============================================================================
// Test Setup
// =============================================================================

describe('usePaperTrading', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()

    // 重置 store
    act(() => {
      usePaperTradingStore.setState({
        accounts: [],
        activeAccountId: null,
      })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  // =============================================================================
  // 初始状态测试
  // =============================================================================

  describe('初始状态', () => {
    it('没有账户时应该返回 null', () => {
      const { result } = renderHook(() => usePaperTrading())

      expect(result.current.account).toBeNull()
      expect(result.current.accountId).toBeNull()
      expect(result.current.stats).toBeNull()
    })

    it('应该返回 loading 和 error 状态', () => {
      const { result } = renderHook(() => usePaperTrading())

      expect(result.current.loading).toBe(false)
      expect(result.current.error).toBeNull()
    })
  })

  // =============================================================================
  // 账户管理测试
  // =============================================================================

  describe('账户管理', () => {
    describe('initAccount', () => {
      it('应该创建新账户', () => {
        const { result } = renderHook(() => usePaperTrading())

        let accountId: string = ''
        act(() => {
          accountId = result.current.initAccount('agent_1', 10000)
        })

        expect(accountId).toBeTruthy()
        expect(accountId).toMatch(/^paper_/)
      })

      it('创建后应该能获取账户', () => {
        const { result } = renderHook(() => usePaperTrading())

        act(() => {
          result.current.initAccount('agent_1', 10000)
        })

        // 使用 agentId 获取账户
        const { result: result2 } = renderHook(() => usePaperTrading({ agentId: 'agent_1' }))

        expect(result2.current.account).toBeDefined()
        expect(result2.current.account?.agentId).toBe('agent_1')
        expect(result2.current.account?.initialCapital).toBe(10000)
      })
    })

    describe('deleteAccount', () => {
      it('应该删除账户', () => {
        const { result } = renderHook(() => usePaperTrading())

        let accountId: string = ''
        act(() => {
          accountId = result.current.initAccount('agent_1', 10000)
        })

        act(() => {
          result.current.deleteAccount(accountId)
        })

        const accounts = usePaperTradingStore.getState().accounts
        expect(accounts.find((a) => a.id === accountId)).toBeUndefined()
      })
    })

    describe('setActiveAccount', () => {
      it('应该设置活跃账户', () => {
        const { result } = renderHook(() => usePaperTrading())

        let accountId: string = ''
        act(() => {
          accountId = result.current.initAccount('agent_1', 10000)
        })

        act(() => {
          result.current.setActiveAccount(accountId)
        })

        expect(usePaperTradingStore.getState().activeAccountId).toBe(accountId)
      })

      it('应该能清除活跃账户', () => {
        const { result } = renderHook(() => usePaperTrading())

        let accountId: string = ''
        act(() => {
          accountId = result.current.initAccount('agent_1', 10000)
          result.current.setActiveAccount(accountId)
        })

        act(() => {
          result.current.setActiveAccount(null)
        })

        expect(usePaperTradingStore.getState().activeAccountId).toBeNull()
      })
    })
  })

  // =============================================================================
  // 交易操作测试
  // =============================================================================

  describe('交易操作', () => {
    let accountId: string

    beforeEach(() => {
      // 创建测试账户
      const state = usePaperTradingStore.getState()
      accountId = state.initAccount('agent_test', 10000)
      state.setActiveAccount(accountId)
    })

    describe('buy', () => {
      it('应该成功买入', () => {
        const { result } = renderHook(() => usePaperTrading())

        let buyResult: any
        act(() => {
          buyResult = result.current.buy('BTC/USDT', 0.01, 50000)
        })

        expect(buyResult.success).toBe(true)
        expect(buyResult.trade).toBeDefined()
        expect(buyResult.trade?.side).toBe('buy')
      })

      it('余额不足时应该失败', () => {
        const { result } = renderHook(() => usePaperTrading())

        let buyResult: any
        act(() => {
          // 尝试买入超过余额的金额
          buyResult = result.current.buy('BTC/USDT', 1, 50000) // 50000 USDT > 10000
        })

        expect(buyResult.success).toBe(false)
        expect(buyResult.error).toBeTruthy()
      })

      it('没有账户时应该失败', () => {
        // 清除活跃账户
        act(() => {
          usePaperTradingStore.getState().setActiveAccount(null)
        })

        const { result } = renderHook(() => usePaperTrading())

        let buyResult: any
        act(() => {
          buyResult = result.current.buy('BTC/USDT', 0.01, 50000)
        })

        expect(buyResult.success).toBe(false)
        expect(buyResult.error).toBe('账户不存在')
      })
    })

    describe('sell', () => {
      it('有持仓时应该成功卖出', () => {
        const { result } = renderHook(() => usePaperTrading())

        // 先买入
        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        // 再卖出
        let sellResult: any
        act(() => {
          sellResult = result.current.sell('BTC/USDT', 0.05, 51000)
        })

        expect(sellResult.success).toBe(true)
      })

      it('无持仓时应该失败', () => {
        const { result } = renderHook(() => usePaperTrading())

        let sellResult: any
        act(() => {
          sellResult = result.current.sell('BTC/USDT', 0.1, 50000)
        })

        expect(sellResult.success).toBe(false)
      })
    })

    describe('closePosition', () => {
      it('应该关闭持仓', () => {
        const { result } = renderHook(() => usePaperTrading())

        // 买入创建持仓
        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        // 从账户获取持仓 ID
        const position = result.current.getPositionBySymbol('BTC/USDT')
        expect(position).toBeDefined()
        const positionId = position!.id

        // 关闭持仓
        let closeResult: any
        act(() => {
          closeResult = result.current.closePosition(positionId, 51000)
        })

        expect(closeResult.success).toBe(true)
      })
    })

    describe('closeAllPositions', () => {
      it('应该关闭所有持仓', () => {
        const { result } = renderHook(() => usePaperTrading())

        // 买入多个持仓
        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
          result.current.buy('ETH/USDT', 1, 3000)
        })

        // 关闭所有持仓
        let results: any[]
        act(() => {
          results = result.current.closeAllPositions({
            'BTC/USDT': 51000,
            'ETH/USDT': 3100,
          })
        })

        expect(results!.every((r) => r.success)).toBe(true)
      })
    })
  })

  // =============================================================================
  // 持仓更新测试
  // =============================================================================

  describe('持仓更新', () => {
    let accountId: string

    beforeEach(() => {
      const state = usePaperTradingStore.getState()
      accountId = state.initAccount('agent_test', 10000)
      state.setActiveAccount(accountId)
    })

    describe('updatePrice', () => {
      it('应该更新持仓价格', () => {
        const { result } = renderHook(() => usePaperTrading())

        // 创建持仓
        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        // 更新价格
        act(() => {
          result.current.updatePrice('BTC/USDT', 55000)
        })

        const position = result.current.getPositionBySymbol('BTC/USDT')
        expect(position?.currentPrice).toBe(55000)
      })
    })

    describe('updateAllPrices', () => {
      it('应该批量更新价格', () => {
        const { result } = renderHook(() => usePaperTrading())

        // 创建多个持仓
        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
          result.current.buy('ETH/USDT', 1, 3000)
        })

        // 批量更新价格
        act(() => {
          result.current.updateAllPrices({
            'BTC/USDT': 55000,
            'ETH/USDT': 3200,
          })
        })

        expect(result.current.getPositionBySymbol('BTC/USDT')?.currentPrice).toBe(55000)
        expect(result.current.getPositionBySymbol('ETH/USDT')?.currentPrice).toBe(3200)
      })
    })
  })

  // =============================================================================
  // 便捷方法测试
  // =============================================================================

  describe('便捷方法', () => {
    let accountId: string

    beforeEach(() => {
      const state = usePaperTradingStore.getState()
      accountId = state.initAccount('agent_test', 10000)
      state.setActiveAccount(accountId)
    })

    describe('getPositionBySymbol', () => {
      it('应该返回指定交易对的持仓', () => {
        const { result } = renderHook(() => usePaperTrading())

        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        const position = result.current.getPositionBySymbol('BTC/USDT')
        expect(position).toBeDefined()
        expect(position?.symbol).toBe('BTC/USDT')
      })

      it('无持仓时应该返回 undefined', () => {
        const { result } = renderHook(() => usePaperTrading())

        const position = result.current.getPositionBySymbol('BTC/USDT')
        expect(position).toBeUndefined()
      })
    })

    describe('hasPosition', () => {
      it('有持仓时应该返回 true', () => {
        const { result } = renderHook(() => usePaperTrading())

        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        expect(result.current.hasPosition('BTC/USDT')).toBe(true)
      })

      it('无持仓时应该返回 false', () => {
        const { result } = renderHook(() => usePaperTrading())

        expect(result.current.hasPosition('BTC/USDT')).toBe(false)
      })
    })

    describe('canBuy', () => {
      it('余额充足时应该返回 can: true', () => {
        const { result } = renderHook(() => usePaperTrading())

        const check = result.current.canBuy('BTC/USDT', 0.1, 50000)
        expect(check.can).toBe(true)
      })

      it('余额不足时应该返回 can: false', () => {
        const { result } = renderHook(() => usePaperTrading())

        const check = result.current.canBuy('BTC/USDT', 1, 50000)
        expect(check.can).toBe(false)
        expect(check.reason).toBe('余额不足')
      })

      it('订单金额太小时应该返回 can: false', () => {
        const { result } = renderHook(() => usePaperTrading())

        const check = result.current.canBuy('BTC/USDT', 0.0001, 50000)
        expect(check.can).toBe(false)
        expect(check.reason).toBe('订单金额不足 10 USDT')
      })
    })

    describe('canSell', () => {
      it('有足够持仓时应该返回 can: true', () => {
        const { result } = renderHook(() => usePaperTrading())

        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        const check = result.current.canSell('BTC/USDT', 0.05)
        expect(check.can).toBe(true)
      })

      it('无持仓时应该返回 can: false', () => {
        const { result } = renderHook(() => usePaperTrading())

        const check = result.current.canSell('BTC/USDT', 0.1)
        expect(check.can).toBe(false)
        expect(check.reason).toBe('无持仓')
      })

      it('持仓不足时应该返回 can: false', () => {
        const { result } = renderHook(() => usePaperTrading())

        act(() => {
          result.current.buy('BTC/USDT', 0.1, 50000)
        })

        const check = result.current.canSell('BTC/USDT', 0.2)
        expect(check.can).toBe(false)
        expect(check.reason).toBe('持仓不足')
      })
    })
  })

  // =============================================================================
  // 统计信息测试
  // =============================================================================

  describe('统计信息', () => {
    it('应该返回账户统计', () => {
      // 先创建并激活账户
      const state = usePaperTradingStore.getState()
      const accountId = state.initAccount('agent_stats', 10000)
      state.setActiveAccount(accountId)

      // 然后获取 hook
      const { result } = renderHook(() => usePaperTrading())

      // stats 应该存在
      expect(result.current.account).toBeDefined()
      expect(result.current.stats).toBeDefined()
      // totalEquity 至少等于初始资金
      expect(result.current.stats?.totalEquity).toBeGreaterThanOrEqual(10000)
    })
  })

  // =============================================================================
  // 选项测试
  // =============================================================================

  describe('Hook 选项', () => {
    it('应该支持 accountId 选项', () => {
      const state = usePaperTradingStore.getState()
      const accountId = state.initAccount('agent_1', 10000)

      const { result } = renderHook(() => usePaperTrading({ accountId }))

      expect(result.current.account).toBeDefined()
      expect(result.current.account?.id).toBe(accountId)
    })

    it('应该支持 agentId 选项', () => {
      const state = usePaperTradingStore.getState()
      state.initAccount('agent_specific', 10000)

      const { result } = renderHook(() => usePaperTrading({ agentId: 'agent_specific' }))

      expect(result.current.account).toBeDefined()
      expect(result.current.account?.agentId).toBe('agent_specific')
    })
  })
})

// =============================================================================
// usePaperTradingByAgent 测试
// =============================================================================

describe('usePaperTradingByAgent', () => {
  beforeEach(() => {
    act(() => {
      usePaperTradingStore.setState({
        accounts: [],
        activeAccountId: null,
      })
    })
  })

  it('应该使用 agentId 获取账户', () => {
    const state = usePaperTradingStore.getState()
    state.initAccount('my_agent', 5000)

    const { result } = renderHook(() => usePaperTradingByAgent('my_agent'))

    expect(result.current.account).toBeDefined()
    expect(result.current.account?.agentId).toBe('my_agent')
  })
})

// =============================================================================
// usePaperTradingAccounts 测试
// =============================================================================

describe('usePaperTradingAccounts', () => {
  beforeEach(() => {
    act(() => {
      usePaperTradingStore.setState({
        accounts: [],
        activeAccountId: null,
      })
    })
  })

  it('应该返回所有账户', () => {
    const state = usePaperTradingStore.getState()
    state.initAccount('agent_1', 10000)
    state.initAccount('agent_2', 20000)

    const { result } = renderHook(() => usePaperTradingAccounts())

    expect(result.current.accounts).toHaveLength(2)
  })

  it('应该返回活跃账户 ID', () => {
    const state = usePaperTradingStore.getState()
    const accountId = state.initAccount('agent_1', 10000)
    state.setActiveAccount(accountId)

    const { result } = renderHook(() => usePaperTradingAccounts())

    expect(result.current.activeAccountId).toBe(accountId)
  })
})
