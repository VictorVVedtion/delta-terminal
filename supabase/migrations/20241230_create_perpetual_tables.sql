-- Migration: Create Perpetual Futures Trading Tables
-- Date: 2024-12-30
-- Description: Add perpetual_accounts and perpetual_positions tables for futures trading

-- =============================================================================
-- 永续合约账户表
-- =============================================================================
CREATE TABLE IF NOT EXISTS perpetual_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exchange VARCHAR(50) NOT NULL,
  wallet_address VARCHAR(100),

  -- 账户价值
  total_equity NUMERIC(20, 8) DEFAULT 0,
  available_balance NUMERIC(20, 8) DEFAULT 0,
  withdrawable NUMERIC(20, 8) DEFAULT 0,

  -- 保证金信息
  cross_margin_account_value NUMERIC(20, 8) DEFAULT 0,
  cross_margin_used NUMERIC(20, 8) DEFAULT 0,
  cross_margin_notional NUMERIC(20, 8) DEFAULT 0,
  cross_maintenance_margin_used NUMERIC(20, 8) DEFAULT 0,

  -- 风险指标
  margin_ratio NUMERIC(10, 4) DEFAULT 999,
  risk_level VARCHAR(20) DEFAULT 'safe',

  -- 盈亏汇总
  total_unrealized_pnl NUMERIC(20, 8) DEFAULT 0,
  daily_realized_pnl NUMERIC(20, 8) DEFAULT 0,
  total_realized_pnl NUMERIC(20, 8) DEFAULT 0,

  -- 时间戳
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- 约束
  CONSTRAINT check_exchange CHECK (exchange IN ('hyperliquid', 'binance', 'okx', 'bybit', 'bitget')),
  CONSTRAINT check_risk_level CHECK (risk_level IN ('safe', 'warning', 'danger', 'liquidation')),
  CONSTRAINT unique_user_exchange UNIQUE (user_id, exchange)
);

-- 索引
CREATE INDEX idx_perpetual_accounts_user_id ON perpetual_accounts(user_id);
CREATE INDEX idx_perpetual_accounts_exchange ON perpetual_accounts(exchange);
CREATE INDEX idx_perpetual_accounts_risk_level ON perpetual_accounts(risk_level) WHERE risk_level != 'safe';

-- RLS 策略
ALTER TABLE perpetual_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own perpetual accounts"
  ON perpetual_accounts FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own perpetual accounts"
  ON perpetual_accounts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own perpetual accounts"
  ON perpetual_accounts FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own perpetual accounts"
  ON perpetual_accounts FOR DELETE
  USING (auth.uid() = user_id);

-- =============================================================================
-- 永续合约持仓表
-- =============================================================================
CREATE TABLE IF NOT EXISTS perpetual_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES perpetual_accounts(id) ON DELETE CASCADE,
  strategy_id UUID REFERENCES strategies(id) ON DELETE SET NULL,

  -- 交易对信息
  coin VARCHAR(20) NOT NULL,
  symbol VARCHAR(50) NOT NULL,

  -- 持仓信息
  side VARCHAR(10) NOT NULL,
  size NUMERIC(20, 8) NOT NULL,
  notional_value NUMERIC(20, 8) NOT NULL,

  -- 价格信息
  entry_price NUMERIC(20, 8) NOT NULL,
  mark_price NUMERIC(20, 8) NOT NULL,
  liquidation_price NUMERIC(20, 8),

  -- 杠杆与保证金
  leverage INTEGER NOT NULL DEFAULT 1,
  margin_mode VARCHAR(10) NOT NULL DEFAULT 'cross',
  leverage_raw_usd NUMERIC(20, 8),
  max_leverage INTEGER DEFAULT 50,
  margin_used NUMERIC(20, 8) DEFAULT 0,
  initial_margin NUMERIC(20, 8) DEFAULT 0,
  maintenance_margin NUMERIC(20, 8) DEFAULT 0,

  -- 盈亏
  unrealized_pnl NUMERIC(20, 8) DEFAULT 0,
  unrealized_pnl_percent NUMERIC(10, 4) DEFAULT 0,
  return_on_equity NUMERIC(10, 4) DEFAULT 0,

  -- 资金费用累计
  cum_funding_all_time NUMERIC(20, 8) DEFAULT 0,
  cum_funding_since_change NUMERIC(20, 8) DEFAULT 0,
  cum_funding_since_open NUMERIC(20, 8) DEFAULT 0,

  -- 止盈止损
  take_profit_price NUMERIC(20, 8),
  stop_loss_price NUMERIC(20, 8),

  -- 时间戳
  opened_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  -- 约束
  CONSTRAINT check_side CHECK (side IN ('long', 'short')),
  CONSTRAINT check_margin_mode CHECK (margin_mode IN ('cross', 'isolated')),
  CONSTRAINT check_leverage CHECK (leverage >= 1 AND leverage <= 125)
);

-- 索引
CREATE INDEX idx_perpetual_positions_account_id ON perpetual_positions(account_id);
CREATE INDEX idx_perpetual_positions_strategy_id ON perpetual_positions(strategy_id);
CREATE INDEX idx_perpetual_positions_coin ON perpetual_positions(coin);
CREATE INDEX idx_perpetual_positions_symbol ON perpetual_positions(symbol);
CREATE INDEX idx_perpetual_positions_side ON perpetual_positions(side);

-- RLS 策略 (通过 account_id 关联到 user_id)
ALTER TABLE perpetual_positions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own perpetual positions"
  ON perpetual_positions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM perpetual_accounts
      WHERE perpetual_accounts.id = perpetual_positions.account_id
      AND perpetual_accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert own perpetual positions"
  ON perpetual_positions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM perpetual_accounts
      WHERE perpetual_accounts.id = perpetual_positions.account_id
      AND perpetual_accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can update own perpetual positions"
  ON perpetual_positions FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM perpetual_accounts
      WHERE perpetual_accounts.id = perpetual_positions.account_id
      AND perpetual_accounts.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete own perpetual positions"
  ON perpetual_positions FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM perpetual_accounts
      WHERE perpetual_accounts.id = perpetual_positions.account_id
      AND perpetual_accounts.user_id = auth.uid()
    )
  );

-- =============================================================================
-- 更新触发器
-- =============================================================================
CREATE OR REPLACE FUNCTION update_perpetual_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER perpetual_accounts_updated_at
  BEFORE UPDATE ON perpetual_accounts
  FOR EACH ROW
  EXECUTE FUNCTION update_perpetual_updated_at();

CREATE TRIGGER perpetual_positions_updated_at
  BEFORE UPDATE ON perpetual_positions
  FOR EACH ROW
  EXECUTE FUNCTION update_perpetual_updated_at();

-- =============================================================================
-- 注释
-- =============================================================================
COMMENT ON TABLE perpetual_accounts IS '永续合约交易账户，存储用户在各交易所的永续合约账户状态';
COMMENT ON TABLE perpetual_positions IS '永续合约持仓，存储用户的永续合约仓位信息';

COMMENT ON COLUMN perpetual_accounts.margin_ratio IS '保证金率 = 总权益 / 维持保证金 * 100';
COMMENT ON COLUMN perpetual_accounts.risk_level IS '风险等级: safe(>150%), warning(120-150%), danger(110-120%), liquidation(<110%)';

COMMENT ON COLUMN perpetual_positions.leverage IS '杠杆倍数 (1-125)';
COMMENT ON COLUMN perpetual_positions.margin_mode IS '保证金模式: cross(全仓), isolated(逐仓)';
COMMENT ON COLUMN perpetual_positions.liquidation_price IS '强平价格，null表示无法计算或非常安全';
COMMENT ON COLUMN perpetual_positions.return_on_equity IS 'ROE = 未实现盈亏 / 初始保证金 * 100';
