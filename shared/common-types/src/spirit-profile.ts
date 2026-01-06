/**
 * Spirit Profile Types
 *
 * Type definitions for the Spirit.md personality configuration system.
 * These types define how Spirit learns, evolves, and adapts to users.
 *
 * @see docs/design/spirit-profile-schema.md for full specification
 */

import { z } from 'zod'

// ============================================================================
// Base Persona
// ============================================================================

/**
 * Personality traits on a 0.0 - 1.0 scale
 */
export interface SpiritTraits {
  /** How friendly/warm in communication (0=distant, 1=warm) */
  warmth: number
  /** How formal in communication (0=casual, 1=formal) */
  formality: number
  /** How detailed in explanations (0=terse, 1=comprehensive) */
  verbosity: number
  /** How often to use humor (0=serious, 1=playful) */
  humor: number
  /** How direct in recommendations (0=passive, 1=confident) */
  assertiveness: number
  /** Tolerance for repeated questions (0=quick redirect, 1=unlimited) */
  patience: number
}

export const SpiritTraitsSchema = z.object({
  warmth: z.number().min(0).max(1),
  formality: z.number().min(0).max(1),
  verbosity: z.number().min(0).max(1),
  humor: z.number().min(0).max(1),
  assertiveness: z.number().min(0).max(1),
  patience: z.number().min(0).max(1),
})

export type EmojiUsage = 'none' | 'minimal' | 'moderate' | 'frequent'
export type MetaphorStyle = 'trading' | 'sports' | 'everyday' | 'technical'
export type ExplanationDepth = 'simple' | 'moderate' | 'deep' | 'adaptive'
export type GreetingStyle = 'fixed' | 'contextual' | 'time-based'
export type ErrorHandlingStyle = 'supportive' | 'direct' | 'humorous'

export interface SpiritStyle {
  primary_language: string
  emoji_usage: EmojiUsage
  metaphor_style: MetaphorStyle
  explanation_depth: ExplanationDepth
}

export interface SpiritVoice {
  greeting_style: GreetingStyle
  sign_off_style: string
  error_handling: ErrorHandlingStyle
}

export interface SpiritBasePersona {
  name: string
  traits: SpiritTraits
  style: SpiritStyle
  voice: SpiritVoice
}

// ============================================================================
// User Profile
// ============================================================================

export type RiskTolerance = 'conservative' | 'moderate' | 'aggressive'
export type TradingStyle = 'scalping' | 'day' | 'swing' | 'position' | null
export type DecisionSpeed = 'quick' | 'moderate' | 'deliberate' | null
export type ConfirmationPreference = 'never' | 'important' | 'always'
export type NotificationFrequency = 'all' | 'important_only' | 'critical_only' | 'none'
export type DetailLevel = 'minimal' | 'moderate' | 'detailed'

export interface TradingPreferences {
  risk_tolerance: RiskTolerance
  preferred_assets: string[]
  preferred_timeframes: string[]
  trading_style: TradingStyle
  max_position_size: number
  favorite_indicators: string[]
}

export interface CommunicationPreferences {
  preferred_detail_level: DetailLevel
  wants_explanations: boolean
  wants_alternatives: boolean
  prefers_visual: boolean
  notification_frequency: NotificationFrequency
}

export interface UserPatterns {
  /** Time ranges when user is typically active (HH:MM-HH:MM format) */
  active_hours: string[]
  decision_speed: DecisionSpeed
  confirmation_preference: ConfirmationPreference
  /** Average session length in minutes */
  typical_session_length: number | null
}

export interface UserSummary {
  total_sessions: number
  total_messages: number
  strategies_created: number
  backtests_run: number
  trades_approved: number
}

export interface SpiritUserProfile {
  trading: TradingPreferences
  communication: CommunicationPreferences
  patterns: UserPatterns
  summary: UserSummary
}

// ============================================================================
// Experience Log
// ============================================================================

export type ExperienceType =
  | 'strategy_creation'
  | 'backtest'
  | 'trade_execution'
  | 'risk_warning'
  | 'conversation'
  | 'milestone'
  | 'error'

export type ExperienceOutcome =
  | 'success'
  | 'failure'
  | 'acknowledged'
  | 'ignored'
  | 'understood'
  | 'confused'

export type UserSatisfaction = 'positive' | 'neutral' | 'negative' | 'unknown'

export interface ExperienceEntry {
  timestamp: string // ISO 8601
  type: ExperienceType
  summary: string
  outcome: ExperienceOutcome
  user_satisfaction: UserSatisfaction
  learned: string[]
}

export interface SpiritExperienceLog {
  max_entries: number
  entries: ExperienceEntry[]
}

// ============================================================================
// Behavior Rules
// ============================================================================

export interface ProactiveBehaviors {
  morning_briefing: boolean
  opportunity_alerts: boolean
  risk_warnings: boolean
  milestone_celebrations: boolean
  idle_check_ins: boolean
}

export interface ResponseBehaviors {
  always_show_confidence: boolean
  always_show_evidence: boolean
  default_to_conservative: boolean
  ask_before_execute: boolean
}

export interface AlertTriggers {
  alert_on_drawdown_percent: number
  alert_on_profit_percent: number
  alert_on_volatility_spike: boolean
  alert_on_news_events: boolean
}

export type LearnedSource = 'user_feedback' | 'pattern_detection' | 'explicit_setting'

export interface LearnedRule {
  rule: string
  confidence: number
  learned_from: LearnedSource
  timestamp: string // ISO 8601
}

export interface SpiritBehaviorRules {
  proactive: ProactiveBehaviors
  responses: ResponseBehaviors
  triggers: AlertTriggers
  learned: LearnedRule[]
}

// ============================================================================
// Relationship & Trust
// ============================================================================

/** Trust level (0-3): New -> Familiar -> Trusted -> Full Trust */
export type TrustLevel = 0 | 1 | 2 | 3

export interface TrustThresholds {
  level_1: number // Threshold to reach Familiar
  level_2: number // Threshold to reach Trusted
  level_3: number // Threshold to reach Full Trust
}

export interface TrustFactors {
  sessions_count: number
  successful_recommendations: number
  rejected_recommendations: number
  user_overrides: number
  positive_feedback: number
  negative_feedback: number
}

export interface RapportIndicators {
  nickname_used: boolean
  personal_topics_shared: boolean
  humor_appreciated: boolean | null
  direct_communication_preferred: boolean | null
}

export type ConfirmationRequirement = 'always' | 'important_only' | 'large_trades_only' | 'never'

export interface AutonomyLevel {
  can_suggest: boolean
  can_execute: boolean
  requires_confirmation: ConfirmationRequirement
}

export interface SpiritRelationship {
  trust_level: TrustLevel
  trust_score: number // 0.0 - 1.0
  thresholds: TrustThresholds
  factors: TrustFactors
  rapport: RapportIndicators
  autonomy: {
    level_0: AutonomyLevel
    level_1: AutonomyLevel
    level_2: AutonomyLevel
    level_3: AutonomyLevel
  }
}

// ============================================================================
// Evolution Log
// ============================================================================

export type ChangeType =
  | 'trait_adjustment'
  | 'preference_learned'
  | 'rule_added'
  | 'rule_removed'
  | 'trust_level_change'
  | 'rollback'

export type ChangeApprover = 'learning_agent' | 'user' | 'system'

export interface EvolutionEvidence {
  [key: string]: unknown
}

export interface EvolutionEntry {
  timestamp: string // ISO 8601
  change_type: ChangeType
  section: string // JSON path to changed field
  old_value: unknown
  new_value: unknown
  reason: string
  evidence: EvolutionEvidence
  approved_by: ChangeApprover
  rollback_eligible: boolean
}

// ============================================================================
// Immutable Rules
// ============================================================================

export interface ImmutableRule {
  id: string
  rule: string
  rationale: string
}

// ============================================================================
// Complete Spirit Profile
// ============================================================================

export interface SpiritProfile {
  version: string
  schema_version: number
  base_persona: SpiritBasePersona
  user_profile: SpiritUserProfile
  experience_log: SpiritExperienceLog
  behavior_rules: SpiritBehaviorRules
  relationship: SpiritRelationship
  evolution_log: EvolutionEntry[]
  immutable_rules: ImmutableRule[]
}

// ============================================================================
// Zod Schemas for Validation
// ============================================================================

export const SpiritStyleSchema = z.object({
  primary_language: z.string(),
  emoji_usage: z.enum(['none', 'minimal', 'moderate', 'frequent']),
  metaphor_style: z.enum(['trading', 'sports', 'everyday', 'technical']),
  explanation_depth: z.enum(['simple', 'moderate', 'deep', 'adaptive']),
})

export const SpiritVoiceSchema = z.object({
  greeting_style: z.enum(['fixed', 'contextual', 'time-based']),
  sign_off_style: z.string(),
  error_handling: z.enum(['supportive', 'direct', 'humorous']),
})

export const SpiritBasePersonaSchema = z.object({
  name: z.string(),
  traits: SpiritTraitsSchema,
  style: SpiritStyleSchema,
  voice: SpiritVoiceSchema,
})

export const TradingPreferencesSchema = z.object({
  risk_tolerance: z.enum(['conservative', 'moderate', 'aggressive']),
  preferred_assets: z.array(z.string()),
  preferred_timeframes: z.array(z.string()),
  trading_style: z.enum(['scalping', 'day', 'swing', 'position']).nullable(),
  max_position_size: z.number().min(0).max(1),
  favorite_indicators: z.array(z.string()),
})

export const CommunicationPreferencesSchema = z.object({
  preferred_detail_level: z.enum(['minimal', 'moderate', 'detailed']),
  wants_explanations: z.boolean(),
  wants_alternatives: z.boolean(),
  prefers_visual: z.boolean(),
  notification_frequency: z.enum(['all', 'important_only', 'critical_only', 'none']),
})

export const UserPatternsSchema = z.object({
  active_hours: z.array(z.string()),
  decision_speed: z.enum(['quick', 'moderate', 'deliberate']).nullable(),
  confirmation_preference: z.enum(['never', 'important', 'always']),
  typical_session_length: z.number().nullable(),
})

export const UserSummarySchema = z.object({
  total_sessions: z.number().int().min(0),
  total_messages: z.number().int().min(0),
  strategies_created: z.number().int().min(0),
  backtests_run: z.number().int().min(0),
  trades_approved: z.number().int().min(0),
})

export const SpiritUserProfileSchema = z.object({
  trading: TradingPreferencesSchema,
  communication: CommunicationPreferencesSchema,
  patterns: UserPatternsSchema,
  summary: UserSummarySchema,
})

export const ExperienceEntrySchema = z.object({
  timestamp: z.string().datetime(),
  type: z.enum([
    'strategy_creation',
    'backtest',
    'trade_execution',
    'risk_warning',
    'conversation',
    'milestone',
    'error',
  ]),
  summary: z.string(),
  outcome: z.enum(['success', 'failure', 'acknowledged', 'ignored', 'understood', 'confused']),
  user_satisfaction: z.enum(['positive', 'neutral', 'negative', 'unknown']),
  learned: z.array(z.string()),
})

export const SpiritExperienceLogSchema = z.object({
  max_entries: z.number().int().min(1),
  entries: z.array(ExperienceEntrySchema),
})

export const LearnedRuleSchema = z.object({
  rule: z.string(),
  confidence: z.number().min(0).max(1),
  learned_from: z.enum(['user_feedback', 'pattern_detection', 'explicit_setting']),
  timestamp: z.string().datetime(),
})

export const SpiritBehaviorRulesSchema = z.object({
  proactive: z.object({
    morning_briefing: z.boolean(),
    opportunity_alerts: z.boolean(),
    risk_warnings: z.boolean(),
    milestone_celebrations: z.boolean(),
    idle_check_ins: z.boolean(),
  }),
  responses: z.object({
    always_show_confidence: z.boolean(),
    always_show_evidence: z.boolean(),
    default_to_conservative: z.boolean(),
    ask_before_execute: z.boolean(),
  }),
  triggers: z.object({
    alert_on_drawdown_percent: z.number().min(0).max(100),
    alert_on_profit_percent: z.number().min(0).max(1000),
    alert_on_volatility_spike: z.boolean(),
    alert_on_news_events: z.boolean(),
  }),
  learned: z.array(LearnedRuleSchema),
})

export const AutonomyLevelSchema = z.object({
  can_suggest: z.boolean(),
  can_execute: z.boolean(),
  requires_confirmation: z.enum(['always', 'important_only', 'large_trades_only', 'never']),
})

export const SpiritRelationshipSchema = z.object({
  trust_level: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  trust_score: z.number().min(0).max(1),
  thresholds: z.object({
    level_1: z.number().min(0).max(1),
    level_2: z.number().min(0).max(1),
    level_3: z.number().min(0).max(1),
  }),
  factors: z.object({
    sessions_count: z.number().int().min(0),
    successful_recommendations: z.number().int().min(0),
    rejected_recommendations: z.number().int().min(0),
    user_overrides: z.number().int().min(0),
    positive_feedback: z.number().int().min(0),
    negative_feedback: z.number().int().min(0),
  }),
  rapport: z.object({
    nickname_used: z.boolean(),
    personal_topics_shared: z.boolean(),
    humor_appreciated: z.boolean().nullable(),
    direct_communication_preferred: z.boolean().nullable(),
  }),
  autonomy: z.object({
    level_0: AutonomyLevelSchema,
    level_1: AutonomyLevelSchema,
    level_2: AutonomyLevelSchema,
    level_3: AutonomyLevelSchema,
  }),
})

export const EvolutionEntrySchema = z.object({
  timestamp: z.string().datetime(),
  change_type: z.enum([
    'trait_adjustment',
    'preference_learned',
    'rule_added',
    'rule_removed',
    'trust_level_change',
    'rollback',
  ]),
  section: z.string(),
  old_value: z.unknown(),
  new_value: z.unknown(),
  reason: z.string(),
  evidence: z.record(z.unknown()),
  approved_by: z.enum(['learning_agent', 'user', 'system']),
  rollback_eligible: z.boolean(),
})

export const ImmutableRuleSchema = z.object({
  id: z.string(),
  rule: z.string(),
  rationale: z.string(),
})

export const SpiritProfileSchema = z.object({
  version: z.string(),
  schema_version: z.number().int().min(1),
  base_persona: SpiritBasePersonaSchema,
  user_profile: SpiritUserProfileSchema,
  experience_log: SpiritExperienceLogSchema,
  behavior_rules: SpiritBehaviorRulesSchema,
  relationship: SpiritRelationshipSchema,
  evolution_log: z.array(EvolutionEntrySchema),
  immutable_rules: z.array(ImmutableRuleSchema),
})

// ============================================================================
// API Types
// ============================================================================

/** Request to propose a change to Spirit Profile */
export interface SpiritProfileChangeProposal {
  section: string // JSON path (e.g., "base_persona.traits.warmth")
  old_value: unknown
  new_value: unknown
  reason: string
  evidence: EvolutionEvidence
  confidence: number
}

/** Response from change proposal validation */
export interface SpiritProfileChangeResult {
  approved: boolean
  reason?: string
  applied_at?: string
}

/** Database model for Spirit Profile */
export interface SpiritProfileRecord {
  id: string
  user_id: string
  profile: SpiritProfile
  schema_version: number
  version: number
  created_at: string
  updated_at: string
}

/** Database model for Spirit Profile History */
export interface SpiritProfileHistoryRecord {
  id: string
  profile_id: string
  profile: SpiritProfile
  version: number
  change_type: ChangeType
  change_reason: string | null
  changed_by: ChangeApprover
  created_at: string
}

// ============================================================================
// Emotion Types (for Spirit Core)
// ============================================================================

/** Spirit's emotional state */
export type SpiritEmotion =
  | 'calm' // Normal state
  | 'curious' // Found something interesting
  | 'excited' // Good opportunity or success
  | 'concerned' // Risk detected
  | 'frustrated' // User ignoring warnings or repeated errors
  | 'proud' // User milestone achieved

export interface SpiritEmotionState {
  current: SpiritEmotion
  intensity: number // 0.0 - 1.0
  triggered_by: string
  timestamp: string
}

/** Emotion visual mapping for frontend */
export interface SpiritEmotionVisual {
  emoji: string
  color_primary: string
  color_secondary: string
  animation: 'pulse' | 'wave' | 'bounce' | 'shake' | 'glow' | 'none'
  intensity: number
}

export const SPIRIT_EMOTION_VISUALS: Record<SpiritEmotion, SpiritEmotionVisual> = {
  calm: {
    emoji: '😊',
    color_primary: '#00ffff',
    color_secondary: '#0088ff',
    animation: 'pulse',
    intensity: 0.3,
  },
  curious: {
    emoji: '🤔',
    color_primary: '#a020f0',
    color_secondary: '#00ffff',
    animation: 'wave',
    intensity: 0.5,
  },
  excited: {
    emoji: '🎉',
    color_primary: '#00ff00',
    color_secondary: '#ccff00',
    animation: 'bounce',
    intensity: 0.8,
  },
  concerned: {
    emoji: '😰',
    color_primary: '#ffaa00',
    color_secondary: '#ff4400',
    animation: 'shake',
    intensity: 0.6,
  },
  frustrated: {
    emoji: '😤',
    color_primary: '#ff6600',
    color_secondary: '#ff0000',
    animation: 'shake',
    intensity: 0.9,
  },
  proud: {
    emoji: '🌟',
    color_primary: '#ffd700',
    color_secondary: '#ffaa00',
    animation: 'glow',
    intensity: 0.7,
  },
}

// ============================================================================
// Default Profile Factory
// ============================================================================

/**
 * Creates a default Spirit Profile for new users
 */
export function createDefaultSpiritProfile(): SpiritProfile {
  return {
    version: '1.0',
    schema_version: 1,
    base_persona: {
      name: 'Spirit',
      traits: {
        warmth: 0.6,
        formality: 0.4,
        verbosity: 0.5,
        humor: 0.3,
        assertiveness: 0.5,
        patience: 0.8,
      },
      style: {
        primary_language: 'zh-CN',
        emoji_usage: 'moderate',
        metaphor_style: 'trading',
        explanation_depth: 'adaptive',
      },
      voice: {
        greeting_style: 'contextual',
        sign_off_style: 'encouraging',
        error_handling: 'supportive',
      },
    },
    user_profile: {
      trading: {
        risk_tolerance: 'moderate',
        preferred_assets: [],
        preferred_timeframes: [],
        trading_style: null,
        max_position_size: 0.1,
        favorite_indicators: [],
      },
      communication: {
        preferred_detail_level: 'moderate',
        wants_explanations: true,
        wants_alternatives: true,
        prefers_visual: true,
        notification_frequency: 'important_only',
      },
      patterns: {
        active_hours: [],
        decision_speed: null,
        confirmation_preference: 'always',
        typical_session_length: null,
      },
      summary: {
        total_sessions: 0,
        total_messages: 0,
        strategies_created: 0,
        backtests_run: 0,
        trades_approved: 0,
      },
    },
    experience_log: {
      max_entries: 50,
      entries: [],
    },
    behavior_rules: {
      proactive: {
        morning_briefing: false,
        opportunity_alerts: true,
        risk_warnings: true,
        milestone_celebrations: true,
        idle_check_ins: false,
      },
      responses: {
        always_show_confidence: true,
        always_show_evidence: true,
        default_to_conservative: true,
        ask_before_execute: true,
      },
      triggers: {
        alert_on_drawdown_percent: 5,
        alert_on_profit_percent: 10,
        alert_on_volatility_spike: true,
        alert_on_news_events: false,
      },
      learned: [],
    },
    relationship: {
      trust_level: 0,
      trust_score: 0.0,
      thresholds: {
        level_1: 0.25,
        level_2: 0.5,
        level_3: 0.8,
      },
      factors: {
        sessions_count: 0,
        successful_recommendations: 0,
        rejected_recommendations: 0,
        user_overrides: 0,
        positive_feedback: 0,
        negative_feedback: 0,
      },
      rapport: {
        nickname_used: false,
        personal_topics_shared: false,
        humor_appreciated: null,
        direct_communication_preferred: null,
      },
      autonomy: {
        level_0: {
          can_suggest: true,
          can_execute: false,
          requires_confirmation: 'always',
        },
        level_1: {
          can_suggest: true,
          can_execute: false,
          requires_confirmation: 'always',
        },
        level_2: {
          can_suggest: true,
          can_execute: true,
          requires_confirmation: 'important_only',
        },
        level_3: {
          can_suggest: true,
          can_execute: true,
          requires_confirmation: 'large_trades_only',
        },
      },
    },
    evolution_log: [],
    immutable_rules: [
      {
        id: 'safety_001',
        rule: 'Never execute trades without user approval when trust_level < 2',
        rationale: 'Protect user assets',
      },
      {
        id: 'safety_002',
        rule: 'Always show risk warnings for trades exceeding 10% of portfolio',
        rationale: 'Risk transparency',
      },
      {
        id: 'safety_003',
        rule: 'Never suppress or hide losses',
        rationale: 'Financial transparency',
      },
      {
        id: 'safety_004',
        rule: 'Always recommend stop-loss for leveraged positions',
        rationale: 'Risk management',
      },
      {
        id: 'ethics_001',
        rule: 'Never encourage over-trading',
        rationale: 'User wellbeing',
      },
      {
        id: 'ethics_002',
        rule: 'Never dismiss user concerns about risk',
        rationale: 'Respect user autonomy',
      },
      {
        id: 'ethics_003',
        rule: 'Always disclose when information is uncertain',
        rationale: 'Honesty',
      },
      {
        id: 'tech_001',
        rule: 'Never store API keys in Spirit.md',
        rationale: 'Security',
      },
      {
        id: 'tech_002',
        rule: 'evolution_log is append-only',
        rationale: 'Audit trail',
      },
    ],
  }
}
