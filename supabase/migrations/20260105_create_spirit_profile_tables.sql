-- Spirit Profile & Memory Tables
-- Spirit.md 人格配置和记忆系统的数据库存储

-- ============================================================================
-- Spirit Profiles (人格配置)
-- ============================================================================

CREATE TABLE IF NOT EXISTS spirit_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  profile JSONB NOT NULL,
  
  schema_version INTEGER NOT NULL DEFAULT 1,
  version INTEGER NOT NULL DEFAULT 1,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  UNIQUE(user_id)
);

CREATE INDEX idx_spirit_profiles_user_id ON spirit_profiles(user_id);

ALTER TABLE spirit_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile" ON spirit_profiles
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can update own profile" ON spirit_profiles
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all profiles" ON spirit_profiles
  FOR ALL USING (auth.role() = 'service_role');

CREATE OR REPLACE FUNCTION update_spirit_profile_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  NEW.version = OLD.version + 1;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER spirit_profile_updated
  BEFORE UPDATE ON spirit_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_spirit_profile_timestamp();

COMMENT ON TABLE spirit_profiles IS 'Spirit 人格配置存储 - 每用户一份 Spirit.md';

-- ============================================================================
-- Spirit Profile History (版本历史)
-- ============================================================================

CREATE TABLE IF NOT EXISTS spirit_profile_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES spirit_profiles(id) ON DELETE CASCADE,
  
  profile JSONB NOT NULL,
  version INTEGER NOT NULL,
  
  change_type VARCHAR(50) NOT NULL,
  change_reason TEXT,
  changed_by VARCHAR(50) NOT NULL,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_spirit_profile_history_lookup 
  ON spirit_profile_history(profile_id, created_at DESC);

ALTER TABLE spirit_profile_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile history" ON spirit_profile_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM spirit_profiles 
      WHERE spirit_profiles.id = spirit_profile_history.profile_id 
      AND spirit_profiles.user_id = auth.uid()
    )
  );

CREATE POLICY "Service can manage all history" ON spirit_profile_history
  FOR ALL USING (auth.role() = 'service_role');

COMMENT ON TABLE spirit_profile_history IS 'Spirit 人格配置变更历史 - 支持回滚';

-- ============================================================================
-- Spirit Episodic Memory (情景记忆)
-- ============================================================================

CREATE TABLE IF NOT EXISTS spirit_episodic_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  event_type VARCHAR(50) NOT NULL,
  event_summary TEXT NOT NULL,
  event_details JSONB,
  
  emotional_valence REAL,
  importance_score REAL NOT NULL DEFAULT 0.5,
  
  occurred_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  
  is_consolidated BOOLEAN NOT NULL DEFAULT FALSE,
  consolidated_at TIMESTAMPTZ
);

CREATE INDEX idx_spirit_episodic_user_time 
  ON spirit_episodic_memories(user_id, occurred_at DESC);
CREATE INDEX idx_spirit_episodic_importance 
  ON spirit_episodic_memories(user_id, importance_score DESC);
CREATE INDEX idx_spirit_episodic_unconsolidated 
  ON spirit_episodic_memories(user_id, is_consolidated) 
  WHERE is_consolidated = FALSE;

ALTER TABLE spirit_episodic_memories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own memories" ON spirit_episodic_memories
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all memories" ON spirit_episodic_memories
  FOR ALL USING (auth.role() = 'service_role');

COMMENT ON TABLE spirit_episodic_memories IS 'Spirit 情景记忆 - 重要事件和里程碑';

-- ============================================================================
-- Spirit Semantic Memory Index (语义记忆索引)
-- ============================================================================

CREATE TABLE IF NOT EXISTS spirit_semantic_memory_index (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  memory_type VARCHAR(50) NOT NULL,
  content_hash VARCHAR(64) NOT NULL,
  content_preview TEXT NOT NULL,
  
  vector_id VARCHAR(100) NOT NULL,
  vector_collection VARCHAR(100) NOT NULL DEFAULT 'spirit_memories',
  
  metadata JSONB,
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_accessed_at TIMESTAMPTZ,
  access_count INTEGER NOT NULL DEFAULT 0,
  
  UNIQUE(user_id, content_hash)
);

CREATE INDEX idx_spirit_semantic_user 
  ON spirit_semantic_memory_index(user_id);
CREATE INDEX idx_spirit_semantic_type 
  ON spirit_semantic_memory_index(user_id, memory_type);
CREATE INDEX idx_spirit_semantic_vector 
  ON spirit_semantic_memory_index(vector_id);

ALTER TABLE spirit_semantic_memory_index ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own semantic index" ON spirit_semantic_memory_index
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all semantic index" ON spirit_semantic_memory_index
  FOR ALL USING (auth.role() = 'service_role');

COMMENT ON TABLE spirit_semantic_memory_index IS 'Spirit 语义记忆索引 - 指向 Qdrant 向量';

-- ============================================================================
-- Spirit Conversation Sessions (会话记录)
-- ============================================================================

CREATE TABLE IF NOT EXISTS spirit_conversation_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ,
  
  message_count INTEGER NOT NULL DEFAULT 0,
  
  summary TEXT,
  topics JSONB,
  
  user_satisfaction VARCHAR(20),
  
  metadata JSONB
);

CREATE INDEX idx_spirit_sessions_user_time 
  ON spirit_conversation_sessions(user_id, started_at DESC);

ALTER TABLE spirit_conversation_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own sessions" ON spirit_conversation_sessions
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Service can manage all sessions" ON spirit_conversation_sessions
  FOR ALL USING (auth.role() = 'service_role');

COMMENT ON TABLE spirit_conversation_sessions IS 'Spirit 会话记录 - 对话摘要和统计';

-- ============================================================================
-- Cleanup Function (可选)
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_old_spirit_history()
RETURNS void AS $$
BEGIN
  DELETE FROM spirit_profile_history 
  WHERE created_at < NOW() - INTERVAL '90 days';
  
  DELETE FROM spirit_episodic_memories 
  WHERE is_consolidated = TRUE 
  AND created_at < NOW() - INTERVAL '180 days'
  AND importance_score < 0.3;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION cleanup_old_spirit_history IS '清理过期的 Spirit 历史数据';
