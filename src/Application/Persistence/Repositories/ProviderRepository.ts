import type { ProviderModelCacheState } from "@/Application/Ports/Interfaces/ProviderModelCacheState";
import { ProviderProfileUrlPolicy } from "@/Application/Security/Paths/ProviderProfileUrlPolicy";

import { EMPTY_MODEL_CACHE_STATE } from "../Config/ProviderModelCacheDefaults";
import { PersistenceError } from "../Errors/PersistenceError";
import { PersistenceErrorMapper } from "../Errors/PersistenceErrorMapper";
import type { ProviderModelCacheStateInput } from "../Interfaces/ProviderModelCacheStateInput";
import type { ProviderModelInput } from "../Interfaces/ProviderModelInput";
import type { ProviderModelRecord } from "../Interfaces/ProviderModelRecord";
import type { ProviderProfileInput } from "../Interfaces/ProviderProfileInput";
import type { ProviderProfileRecord } from "../Interfaces/ProviderProfileRecord";
import type { RepositoryContext } from "../Interfaces/RepositoryContext";
import { ProviderRowMapper } from "../Models/ProviderRowMapper";
import { ProviderSqlSteps } from "../Models/ProviderSqlSteps";
import { SqlRowReader } from "../Models/SqlRowReader";

// Never store secrets here (API keys, auth headers, tokens); credentials live in the native secure store keyed by profile id.
export class ProviderRepository
{
  private readonly context: RepositoryContext;

  constructor(context: RepositoryContext)
  {
    this.context = context;
  }

  private async requireProfile(id: string): Promise<void>
  {
    const { port } = this.context;
    const rows = await port.select(`SELECT id FROM provider_profiles WHERE id = ?`, [id]);

    if (rows.length === 0) {
      throw PersistenceError.constraint(`provider profile '${id}' does not exist`);
    }
  }

  private async profileIdForModel(id: string): Promise<string>
  {
    const { port } = this.context;
    const rows = await port.select(`SELECT profile_id FROM provider_models WHERE id = ?`, [id]);

    if (rows.length === 0) {
      throw PersistenceError.constraint(`provider model '${id}' does not exist`);
    }

    return SqlRowReader.requiredText(rows[0]!["profile_id"], "profile_id");
  }

  async upsertProfile(input: ProviderProfileInput): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();
    ProviderProfileUrlPolicy.validateProviderProfileUrl(input.baseUrl, input.providerType);
    const createdAt = input.createdAt ?? input.updatedAt;

    try {
      if (input.isDefault === true) {
        await port.runTransaction([
          {
            sql: "UPDATE provider_profiles SET is_default = 0, updated_at = ? WHERE id <> ? AND is_default = 1",
            params: [input.updatedAt, input.id],
          },
          ProviderSqlSteps.profileUpsert(input, createdAt, 1, true),
        ]);

        return;
      }

      const step = ProviderSqlSteps.profileUpsert(input, createdAt, 0, input.isDefault === false);
      await port.execute(step.sql, step.params);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async getProfile(id: string): Promise<ProviderProfileRecord | null>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT id, name, provider_type, base_url, is_default, created_at, updated_at
           FROM provider_profiles WHERE id = ?`,
        [id],
      );

      return rows.length > 0 ? ProviderRowMapper.toProfile(rows[0]!) : null;
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async listProfiles(): Promise<readonly ProviderProfileRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(`SELECT id, name, provider_type, base_url, is_default, created_at, updated_at
           FROM provider_profiles ORDER BY name COLLATE NOCASE ASC`);

      return rows.map(ProviderRowMapper.toProfile);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async removeProfile(id: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.runTransaction([
        { sql: `DELETE FROM provider_models WHERE profile_id = ?`, params: [id] },
        { sql: `DELETE FROM provider_model_cache WHERE profile_id = ?`, params: [id] },
        { sql: `DELETE FROM provider_profiles WHERE id = ?`, params: [id] },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async setDefaultProfile(id: string, at: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await this.requireProfile(id);

      await port.runTransaction([
        {
          sql: "UPDATE provider_profiles SET is_default = 0, updated_at = ? WHERE id <> ? AND is_default = 1",
          params: [at, id],
        },
        {
          sql: "UPDATE provider_profiles SET is_default = 1, updated_at = ? WHERE id = ?",
          params: [at, id],
        },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async upsertModel(input: ProviderModelInput): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();
    const createdAt = input.createdAt ?? new Date().toISOString();

    try {
      await this.requireProfile(input.profileId);

      if (input.isDefault === true) {
        await port.runTransaction([
          {
            sql: "UPDATE provider_models SET is_default = 0 WHERE profile_id = ? AND id <> ? AND is_default = 1",
            params: [input.profileId, input.id],
          },
          ProviderSqlSteps.modelUpsert(input, createdAt, 1, true),
        ]);

        return;
      }

      const step = ProviderSqlSteps.modelUpsert(input, createdAt, 0, input.isDefault === false);
      await port.execute(step.sql, step.params);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async setDefaultModel(id: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      const profileId = await this.profileIdForModel(id);

      await port.runTransaction([
        {
          sql: "UPDATE provider_models SET is_default = 0 WHERE profile_id = ? AND id <> ? AND is_default = 1",
          params: [profileId, id],
        },
        {
          sql: "UPDATE provider_models SET is_default = 1 WHERE id = ?",
          params: [id],
        },
      ]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async listModels(profileId: string): Promise<readonly ProviderModelRecord[]>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT id, profile_id, model_id, raw_model_id, display_name, context_window, is_default, created_at,
                  source, discovery_status, owner, metadata_json, capabilities_json,
                  automatic_capabilities_json, capability_overrides_json,
                  capability_provenance_json, capability_last_verified_at,
                  capability_source, reasoning_json, discovered_at, last_seen_at
           FROM provider_models
           WHERE profile_id = ?
           ORDER BY is_default DESC, display_name COLLATE NOCASE ASC, model_id ASC`,
        [profileId],
      );

      return rows.map(ProviderRowMapper.toModel);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async removeModel(id: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await port.execute(`DELETE FROM provider_models WHERE id = ?`, [id]);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async invalidateCapabilityVerification(profileId: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await this.requireProfile(profileId);

      await port.execute(
        `UPDATE provider_models
           SET capability_last_verified_at = NULL
           WHERE profile_id = ?`,
        [profileId],
      );
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async getModelCacheState(profileId: string): Promise<ProviderModelCacheState>
  {
    const { port } = this.context;

    try {
      const rows = await port.select(
        `SELECT status, last_attempted_at, last_refreshed_at,
                  error_code, error_message, model_count
           FROM provider_model_cache WHERE profile_id = ?`,
        [profileId],
      );

      return rows.length === 0 ? EMPTY_MODEL_CACHE_STATE : ProviderRowMapper.toModelCacheState(rows[0]!);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async setModelCacheState(profileId: string, input: ProviderModelCacheStateInput): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await this.requireProfile(profileId);
      const step = ProviderSqlSteps.cacheUpsert(profileId, input);
      await port.execute(step.sql, step.params);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }

  async syncDiscoveredModels(profileId: string, models: readonly ProviderModelInput[], refreshedAt: string): Promise<void>
  {
    const { port, assertWritable } = this.context;

    assertWritable();

    try {
      await this.requireProfile(profileId);
      const uniqueModels = ProviderSqlSteps.uniqueModelsById(models);
      const modelIds = uniqueModels.map((model) => model.modelId);

      const steps = uniqueModels.map((model) =>
        ProviderSqlSteps.modelUpsert(
          { ...model, profileId, discoveryStatus: "current", lastSeenAt: refreshedAt },
          model.createdAt ?? refreshedAt,
          model.isDefault === true ? 1 : 0,
          model.isDefault === true || model.isDefault === false,
        )
      );

      if (modelIds.length === 0) {
        steps.push({
          sql: `UPDATE provider_models SET discovery_status = 'not-currently-discovered' WHERE profile_id = ?`,
          params: [profileId],
        });
      } else {
        const placeholders = modelIds.map(() => "?").join(", ");

        steps.push({
          sql: `UPDATE provider_models
                  SET discovery_status = 'not-currently-discovered'
                  WHERE profile_id = ? AND model_id NOT IN (${placeholders})`,
          params: [profileId, ...modelIds],
        });
      }

      await port.runTransaction(steps);
    } catch (error) {
      throw PersistenceErrorMapper.toPersistenceError(error);
    }
  }
}
