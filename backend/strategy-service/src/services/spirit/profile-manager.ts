import { FastifyBaseLogger } from 'fastify';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../../config/index.js';
import type {
  SpiritProfile,
  SpiritProfileChangeProposal,
  SpiritProfileChangeResult,
  EvolutionEntry,
  ChangeType,
  ChangeApprover,
} from '@delta/common-types';
import { createDefaultSpiritProfile, SpiritProfileSchema } from '@delta/common-types';

interface DriftProtectionConfig {
  maxTraitChangePerUpdate: number;
  maxSectionsChangedPerUpdate: number;
  traitChangesPerWeek: number;
  ruleChangesPerWeek: number;
  maxTraitDriftFromDefault: number;
}

interface ProfileRecord {
  id: string;
  user_id: string;
  profile: SpiritProfile;
  schema_version: number;
  version: number;
  created_at: string;
  updated_at: string;
}

export class SpiritProfileManager {
  private supabase: SupabaseClient;
  private logger: FastifyBaseLogger;
  private defaultProfile: SpiritProfile;

  private readonly driftConfig: DriftProtectionConfig = {
    maxTraitChangePerUpdate: 0.1,
    maxSectionsChangedPerUpdate: 2,
    traitChangesPerWeek: 3,
    ruleChangesPerWeek: 5,
    maxTraitDriftFromDefault: 0.5,
  };

  constructor(logger: FastifyBaseLogger) {
    this.logger = logger;
    this.supabase = createClient(
      config.supabase?.url || process.env.SUPABASE_URL || '',
      config.supabase?.serviceKey || process.env.SUPABASE_SERVICE_KEY || ''
    );
    this.defaultProfile = createDefaultSpiritProfile();
  }

  async getProfile(userId: string): Promise<SpiritProfile | null> {
    try {
      const { data, error } = await this.supabase
        .from('spirit_profiles')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') {
          return null;
        }
        throw error;
      }

      return (data as ProfileRecord).profile;
    } catch (err) {
      this.logger.error({ err, userId }, 'Failed to get Spirit profile');
      throw err;
    }
  }

  async getOrCreateProfile(userId: string): Promise<SpiritProfile> {
    const existing = await this.getProfile(userId);
    if (existing) {
      return existing;
    }
    return this.createProfile(userId);
  }

  async createProfile(
    userId: string,
    customProfile?: Partial<SpiritProfile>
  ): Promise<SpiritProfile> {
    const profile: SpiritProfile = {
      ...this.defaultProfile,
      ...customProfile,
    };

    const validation = SpiritProfileSchema.safeParse(profile);
    if (!validation.success) {
      this.logger.error({ errors: validation.error.errors }, 'Invalid Spirit profile');
      throw new Error('Invalid Spirit profile schema');
    }

    try {
      const { data, error } = await this.supabase
        .from('spirit_profiles')
        .insert({
          user_id: userId,
          profile,
          schema_version: 1,
          version: 1,
        })
        .select()
        .single();

      if (error) throw error;

      this.logger.info({ userId }, 'Created new Spirit profile');
      return (data as ProfileRecord).profile;
    } catch (err) {
      this.logger.error({ err, userId }, 'Failed to create Spirit profile');
      throw err;
    }
  }

  async updateProfile(
    userId: string,
    updates: Partial<SpiritProfile>,
    changedBy: ChangeApprover = 'user',
    reason?: string
  ): Promise<SpiritProfile> {
    const current = await this.getProfile(userId);
    if (!current) {
      throw new Error('Profile not found');
    }

    const updated = this.mergeProfile(current, updates);

    const validation = SpiritProfileSchema.safeParse(updated);
    if (!validation.success) {
      throw new Error('Invalid profile update');
    }

    try {
      const { data: profileData } = await this.supabase
        .from('spirit_profiles')
        .select('id, version')
        .eq('user_id', userId)
        .single();

      const { error } = await this.supabase
        .from('spirit_profiles')
        .update({
          profile: updated,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId);

      if (error) throw error;

      await this.supabase.from('spirit_profile_history').insert({
        profile_id: profileData?.id,
        profile: current,
        version: profileData?.version || 1,
        change_type: 'preference_learned',
        change_reason: reason,
        changed_by: changedBy,
      });

      this.logger.info({ userId, changedBy, reason }, 'Updated Spirit profile');
      return updated;
    } catch (err) {
      this.logger.error({ err, userId }, 'Failed to update Spirit profile');
      throw err;
    }
  }

  async proposeChange(
    userId: string,
    proposal: SpiritProfileChangeProposal
  ): Promise<SpiritProfileChangeResult> {
    const current = await this.getProfile(userId);
    if (!current) {
      return { approved: false, reason: 'Profile not found' };
    }

    const driftCheck = await this.checkDriftProtection(userId, current, proposal);
    if (!driftCheck.approved) {
      this.logger.warn(
        { userId, proposal, reason: driftCheck.reason },
        'Change proposal rejected by drift protection'
      );
      return driftCheck;
    }

    if (this.isImmutablePath(proposal.section)) {
      return { approved: false, reason: 'Cannot modify immutable rules' };
    }

    try {
      const updated = this.applyChange(current, proposal);

      const evolutionEntry: EvolutionEntry = {
        timestamp: new Date().toISOString(),
        change_type: this.inferChangeType(proposal.section),
        section: proposal.section,
        old_value: proposal.old_value,
        new_value: proposal.new_value,
        reason: proposal.reason,
        evidence: proposal.evidence,
        approved_by: 'learning_agent',
        rollback_eligible: true,
      };

      updated.evolution_log.push(evolutionEntry);

      await this.updateProfile(userId, updated, 'learning_agent', proposal.reason);

      return {
        approved: true,
        applied_at: new Date().toISOString(),
      };
    } catch (err) {
      this.logger.error({ err, userId, proposal }, 'Failed to apply change proposal');
      return { approved: false, reason: 'Failed to apply change' };
    }
  }

  private async checkDriftProtection(
    userId: string,
    current: SpiritProfile,
    proposal: SpiritProfileChangeProposal
  ): Promise<SpiritProfileChangeResult> {
    if (proposal.confidence < 0.75) {
      return { approved: false, reason: `Confidence ${proposal.confidence} below threshold 0.75` };
    }

    if (proposal.section.startsWith('base_persona.traits.')) {
      const traitName = proposal.section
        .split('.')
        .pop() as keyof typeof current.base_persona.traits;
      const currentValue = current.base_persona.traits[traitName];
      const newValue = proposal.new_value as number;
      const change = Math.abs(newValue - currentValue);

      if (change > this.driftConfig.maxTraitChangePerUpdate) {
        return {
          approved: false,
          reason: `Trait change ${change.toFixed(2)} exceeds max ${this.driftConfig.maxTraitChangePerUpdate}`,
        };
      }

      const defaultValue = this.defaultProfile.base_persona.traits[traitName];
      const totalDrift = Math.abs(newValue - defaultValue);
      if (totalDrift > this.driftConfig.maxTraitDriftFromDefault) {
        return {
          approved: false,
          reason: `Total drift ${totalDrift.toFixed(2)} from default exceeds max ${this.driftConfig.maxTraitDriftFromDefault}`,
        };
      }
    }

    const recentChanges = await this.getRecentChanges(userId, 7);
    const traitChanges = recentChanges.filter((c) =>
      c.section.startsWith('base_persona.traits.')
    ).length;
    if (traitChanges >= this.driftConfig.traitChangesPerWeek) {
      return {
        approved: false,
        reason: `Weekly trait change limit (${this.driftConfig.traitChangesPerWeek}) reached`,
      };
    }

    return { approved: true };
  }

  private async getRecentChanges(userId: string, days: number): Promise<EvolutionEntry[]> {
    const profile = await this.getProfile(userId);
    if (!profile) return [];

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    return profile.evolution_log.filter((entry) => {
      const entryDate = new Date(entry.timestamp);
      return entryDate >= cutoff;
    });
  }

  private isImmutablePath(path: string): boolean {
    return path.startsWith('immutable_rules');
  }

  private inferChangeType(section: string): ChangeType {
    if (section.startsWith('base_persona.traits.')) return 'trait_adjustment';
    if (section.startsWith('behavior_rules.learned')) return 'rule_added';
    if (section.startsWith('relationship.trust_level')) return 'trust_level_change';
    return 'preference_learned';
  }

  private applyChange(
    profile: SpiritProfile,
    proposal: SpiritProfileChangeProposal
  ): SpiritProfile {
    const updated = JSON.parse(JSON.stringify(profile)) as SpiritProfile;
    const parts = proposal.section.split('.');

    let target: Record<string, unknown> = updated as unknown as Record<string, unknown>;
    for (let i = 0; i < parts.length - 1; i++) {
      target = target[parts[i]] as Record<string, unknown>;
    }

    const lastKey = parts[parts.length - 1];
    target[lastKey] = proposal.new_value;

    return updated;
  }

  private mergeProfile(target: SpiritProfile, source: Partial<SpiritProfile>): SpiritProfile {
    const result = JSON.parse(JSON.stringify(target)) as SpiritProfile;

    if (source.base_persona) {
      result.base_persona = { ...result.base_persona, ...source.base_persona };
      if (source.base_persona.traits) {
        result.base_persona.traits = {
          ...result.base_persona.traits,
          ...source.base_persona.traits,
        };
      }
    }
    if (source.user_profile) {
      result.user_profile = { ...result.user_profile, ...source.user_profile };
    }
    if (source.behavior_rules) {
      result.behavior_rules = { ...result.behavior_rules, ...source.behavior_rules };
    }
    if (source.relationship) {
      result.relationship = { ...result.relationship, ...source.relationship };
    }
    if (source.experience_log) {
      result.experience_log = source.experience_log;
    }
    if (source.evolution_log) {
      result.evolution_log = source.evolution_log;
    }

    return result;
  }

  async rollback(userId: string, toVersion: number): Promise<SpiritProfile | null> {
    try {
      const { data: profileData } = await this.supabase
        .from('spirit_profiles')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (!profileData) return null;

      const { data: historyData } = await this.supabase
        .from('spirit_profile_history')
        .select('profile')
        .eq('profile_id', profileData.id)
        .eq('version', toVersion)
        .single();

      if (!historyData) return null;

      const restoredProfile = historyData.profile as SpiritProfile;

      const evolutionEntry: EvolutionEntry = {
        timestamp: new Date().toISOString(),
        change_type: 'rollback',
        section: '*',
        old_value: null,
        new_value: null,
        reason: `Rollback to version ${toVersion}`,
        evidence: {},
        approved_by: 'user',
        rollback_eligible: false,
      };

      restoredProfile.evolution_log.push(evolutionEntry);

      await this.updateProfile(userId, restoredProfile, 'user', `Rollback to version ${toVersion}`);

      this.logger.info({ userId, toVersion }, 'Profile rolled back');
      return restoredProfile;
    } catch (err) {
      this.logger.error({ err, userId, toVersion }, 'Failed to rollback profile');
      throw err;
    }
  }

  async getProfileHistory(
    userId: string,
    limit = 20
  ): Promise<Array<{ version: number; timestamp: string; change_type: string }>> {
    try {
      const { data: profileData } = await this.supabase
        .from('spirit_profiles')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (!profileData) return [];

      const { data, error } = await this.supabase
        .from('spirit_profile_history')
        .select('version, created_at, change_type')
        .eq('profile_id', profileData.id)
        .order('created_at', { ascending: false })
        .limit(limit);

      if (error) throw error;

      return (data || []).map(
        (row: { version: number; created_at: string; change_type: string }) => ({
          version: row.version,
          timestamp: row.created_at,
          change_type: row.change_type,
        })
      );
    } catch (err) {
      this.logger.error({ err, userId }, 'Failed to get profile history');
      return [];
    }
  }
}
