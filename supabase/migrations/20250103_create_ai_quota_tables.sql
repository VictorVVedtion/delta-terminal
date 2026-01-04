-- AI Quota Management Tables
-- Migration: 20250103_create_ai_quota_tables

-- User AI Usage Records
CREATE TABLE IF NOT EXISTS user_ai_usage (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    plan VARCHAR(20) NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'enterprise')),
    monthly_used DECIMAL(12, 6) NOT NULL DEFAULT 0,
    daily_calls INTEGER NOT NULL DEFAULT 0,
    last_reset_date DATE NOT NULL DEFAULT CURRENT_DATE,
    total_cost DECIMAL(12, 6) NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(user_id)
);

-- AI Usage History (for analytics)
CREATE TABLE IF NOT EXISTS ai_usage_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    model_id VARCHAR(100) NOT NULL,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    total_cost DECIMAL(12, 6) NOT NULL DEFAULT 0,
    request_type VARCHAR(50),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_ai_usage_user_id ON user_ai_usage(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_history_user_id ON ai_usage_history(user_id);
CREATE INDEX IF NOT EXISTS idx_ai_usage_history_created_at ON ai_usage_history(created_at);

-- Updated at trigger
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_user_ai_usage_updated_at ON user_ai_usage;
CREATE TRIGGER update_user_ai_usage_updated_at
    BEFORE UPDATE ON user_ai_usage
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- RLS Policies
ALTER TABLE user_ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_usage_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own usage" ON user_ai_usage
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all usage" ON user_ai_usage
    FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Users can view own history" ON ai_usage_history
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service role can manage all history" ON ai_usage_history
    FOR ALL USING (auth.role() = 'service_role');
