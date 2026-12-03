import type { DatabaseStep } from "@/Application/Ports/Interfaces/DatabaseStep";
import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ProviderCapabilityProvenanceMap } from "@/Application/Ports/Interfaces/ProviderCapabilityProvenanceMap";
import type { ProviderModelMetadata } from "@/Application/Ports/Types/ProviderModelMetadata";
import { CapabilityLayerResolver } from "@/Application/Providers/Capabilities/CapabilityLayerResolver";
import { CapabilityProfileNormalizer } from "@/Application/Providers/Capabilities/CapabilityProfileNormalizer";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

import { MAX_STORED_CACHE_ERROR_LENGTH, MAX_STORED_METADATA_FIELDS, MAX_STORED_METADATA_VALUE_LENGTH } from "../Config/ProviderStorageLimits";
import type { ProviderModelCacheStateInput } from "../Interfaces/ProviderModelCacheStateInput";
import type { ProviderModelInput } from "../Interfaces/ProviderModelInput";
import type { ProviderProfileInput } from "../Interfaces/ProviderProfileInput";

export class ProviderSqlSteps
{
  static profileUpsert(input: ProviderProfileInput, createdAt: string, isDefault: number, updateDefault: boolean): DatabaseStep
  {
    const defaultUpdate = updateDefault ? ", is_default = excluded.is_default" : "";

    return {
      sql: `
      INSERT INTO provider_profiles (
        id, name, provider_type, base_url, is_default, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        provider_type = excluded.provider_type,
        base_url = excluded.base_url,
        updated_at = excluded.updated_at${defaultUpdate}
    `,
      params: [
        input.id,
        input.name,
        input.providerType,
        input.baseUrl,
        isDefault,
        createdAt,
        input.updatedAt,
      ],
    };
  }

  static modelUpsert(input: ProviderModelInput, createdAt: string, isDefault: number, updateDefault: boolean): DatabaseStep
  {
    const defaultUpdate = updateDefault ? ", is_default = excluded.is_default" : "";
    const layers = ProviderSqlSteps.resolveModelCapabilities(input);

    return {
      sql: `
      INSERT INTO provider_models (
        id, profile_id, model_id, raw_model_id, display_name, context_window, is_default, created_at,
        source, discovery_status, owner, metadata_json, capabilities_json,
        automatic_capabilities_json, capability_overrides_json, capability_provenance_json,
        capability_last_verified_at, capability_source, reasoning_json, discovered_at, last_seen_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        profile_id = excluded.profile_id,
        model_id = excluded.model_id,
        raw_model_id = excluded.raw_model_id,
        display_name = excluded.display_name,
        context_window = excluded.context_window,
        source = CASE WHEN provider_models.source = 'manual' THEN 'manual' ELSE excluded.source END,
        discovery_status = excluded.discovery_status,
        owner = excluded.owner,
        metadata_json = excluded.metadata_json,
        capabilities_json = excluded.capabilities_json,
        automatic_capabilities_json = excluded.automatic_capabilities_json,
        capability_overrides_json = excluded.capability_overrides_json,
        capability_provenance_json = excluded.capability_provenance_json,
        capability_last_verified_at = excluded.capability_last_verified_at,
        capability_source = excluded.capability_source,
        reasoning_json = excluded.reasoning_json,
        discovered_at = excluded.discovered_at,
        last_seen_at = excluded.last_seen_at${defaultUpdate}
    `,
      params: [
        input.id,
        input.profileId,
        input.modelId,
        input.rawId ?? input.modelId,
        input.displayName ?? null,
        input.contextWindow ?? null,
        isDefault,
        createdAt,
        input.source ?? "discovered",
        input.discoveryStatus ?? "current",
        input.owner ?? null,
        ProviderSqlSteps.metadataJson(input.metadata),
        ProviderSqlSteps.capabilitiesJson(layers.effective),
        ProviderSqlSteps.capabilitiesJson(layers.automatic),
        ProviderSqlSteps.capabilityOverridesJson(layers.overrides),
        ProviderSqlSteps.capabilityProvenanceJson(layers.effective.provenance),
        input.lastVerifiedAt ?? layers.effective.lastVerifiedAt ?? null,
        input.capabilitySource ?? "unknown",
        ProviderSqlSteps.reasoningJson(input.reasoning),
        input.discoveredAt ?? null,
        input.lastSeenAt ?? null,
      ],
    };
  }

  static cacheUpsert(profileId: string, input: ProviderModelCacheStateInput): DatabaseStep
  {
    return {
      sql: `
      INSERT INTO provider_model_cache (
        profile_id, status, last_attempted_at, last_refreshed_at,
        error_code, error_message, model_count
      )
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(profile_id) DO UPDATE SET
        status = excluded.status,
        last_attempted_at = excluded.last_attempted_at,
        last_refreshed_at = excluded.last_refreshed_at,
        error_code = excluded.error_code,
        error_message = excluded.error_message,
        model_count = excluded.model_count
    `,
      params: [
        profileId,
        input.status,
        input.lastAttemptedAt ?? null,
        input.lastRefreshedAt ?? null,
        input.errorCode?.slice(0, MAX_STORED_CACHE_ERROR_LENGTH) ?? null,
        input.errorMessage?.slice(0, MAX_STORED_CACHE_ERROR_LENGTH) ?? null,
        input.modelCount ?? 0,
      ],
    };
  }

  static uniqueModelsById(models: readonly ProviderModelInput[]): readonly ProviderModelInput[]
  {
    const seen = new Set<string>();
    const unique: ProviderModelInput[] = [];

    for (const model of models) {
      if (seen.has(model.modelId)) {
        continue;
      }

      seen.add(model.modelId);
      unique.push(model);
    }

    return unique;
  }

  private static reasoningJson(reasoning: ProviderModelReasoning | undefined): string | null
  {
    return reasoning === undefined ? null : JSON.stringify(reasoning);
  }

  private static metadataJson(metadata: ProviderModelMetadata | undefined): string | null
  {
    if (metadata === undefined) {
      return null;
    }

    const bounded: Record<string, string | number | boolean | null> = {};

    for (const [key, value] of Object.entries(metadata)) {
      if (Object.keys(bounded).length >= MAX_STORED_METADATA_FIELDS) {
        break;
      }

      bounded[key] = typeof value === "string" ? value.slice(0, MAX_STORED_METADATA_VALUE_LENGTH) : value;
    }

    return JSON.stringify(bounded);
  }

  private static capabilitiesJson(capabilities: ProviderCapabilityProfile | undefined): string | null
  {
    if (capabilities === undefined) {
      return null;
    }

    const normalized = CapabilityProfileNormalizer.normalize({ profile: capabilities });

    return JSON.stringify({
      ...normalized,
      notes: normalized.notes
        .slice(0, 8)
        .map((note) => note.slice(0, MAX_STORED_METADATA_VALUE_LENGTH)),
    });
  }

  private static capabilityOverridesJson(overrides: ProviderCapabilityOverrides): string | null
  {
    return Object.keys(overrides).length === 0 ? null : JSON.stringify(overrides);
  }

  private static capabilityProvenanceJson(provenance: ProviderCapabilityProvenanceMap | undefined): string | null
  {
    return provenance === undefined ? null : JSON.stringify(provenance);
  }

  private static resolveModelCapabilities(input: ProviderModelInput)
  {
    return CapabilityLayerResolver.resolve({
      automatic: input.automaticCapabilities ?? input.capabilities,
      overrides: input.capabilityOverrides,
    });
  }
}
