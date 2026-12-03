import type { ProviderCapabilityOverrides } from "@/Application/Ports/Interfaces/ProviderCapabilityOverrides";
import type { ProviderCapabilityProfile } from "@/Application/Ports/Interfaces/ProviderCapabilityProfile";
import type { ProviderCapabilityProvenanceMap } from "@/Application/Ports/Interfaces/ProviderCapabilityProvenanceMap";
import type { ProviderModelCacheState } from "@/Application/Ports/Interfaces/ProviderModelCacheState";
import type { ProviderCapabilityProvenance } from "@/Application/Ports/Types/ProviderCapabilityProvenance";
import type { ProviderCapabilitySource } from "@/Application/Ports/Types/ProviderCapabilitySource";
import type { ProviderCapabilityValue } from "@/Application/Ports/Types/ProviderCapabilityValue";
import type { ProviderModelDiscoveryStatus } from "@/Application/Ports/Types/ProviderModelDiscoveryStatus";
import type { ProviderModelMetadata } from "@/Application/Ports/Types/ProviderModelMetadata";
import type { ProviderModelSource } from "@/Application/Ports/Types/ProviderModelSource";
import type { SqlRow } from "@/Application/Ports/Types/SqlRow";
import { CapabilityLayerResolver } from "@/Application/Providers/Capabilities/CapabilityLayerResolver";
import { CapabilityOverridesNormalizer } from "@/Application/Providers/Capabilities/CapabilityOverridesNormalizer";
import { CapabilityProfileNormalizer } from "@/Application/Providers/Capabilities/CapabilityProfileNormalizer";
import { UNKNOWN_CAPABILITY_PROFILE } from "@/Application/Providers/Config/UnknownCapabilityProfile";
import { PiReasoningConfigFactory } from "@/Application/Providers/Pi/Models/PiReasoningConfigFactory";
import type { ProviderModelReasoning } from "@/Application/Providers/Pi/Types/ProviderModelReasoning";

import type { ProviderModelRecord } from "../Interfaces/ProviderModelRecord";
import type { ProviderProfileRecord } from "../Interfaces/ProviderProfileRecord";
import type { ProviderType } from "../Types/ProviderType";
import { SqlRowReader } from "./SqlRowReader";

export class ProviderRowMapper
{
  static toProfile(this: void, row: SqlRow): ProviderProfileRecord
  {
    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      name: SqlRowReader.requiredText(row["name"], "name"),
      providerType: SqlRowReader.requiredText(row["provider_type"], "provider_type") as ProviderType,
      baseUrl: SqlRowReader.requiredText(row["base_url"], "base_url"),
      isDefault: SqlRowReader.flag(row["is_default"]),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
      updatedAt: SqlRowReader.requiredText(row["updated_at"], "updated_at"),
    };
  }

  static toModel(this: void, row: SqlRow): ProviderModelRecord
  {
    const storedCapabilities = ProviderRowMapper.parseCapabilities(row["capabilities_json"]);
    const storedProvenance = ProviderRowMapper.parseCapabilityProvenance(row["capability_provenance_json"]);

    const automaticCapabilities = ProviderRowMapper.parseCapabilities(
      row["automatic_capabilities_json"],
      storedProvenance === undefined ? storedCapabilities : { ...storedCapabilities, provenance: storedProvenance },
    );

    const capabilityOverrides = ProviderRowMapper.parseCapabilityOverrides(row["capability_overrides_json"]);

    const layers = CapabilityLayerResolver.resolve({
      automatic: automaticCapabilities,
      overrides: capabilityOverrides,
    });

    const lastVerifiedAt = "capability_last_verified_at" in row ? SqlRowReader.text(row["capability_last_verified_at"]) : (layers.effective.lastVerifiedAt ?? null);
    const effectiveCapabilities = { ...layers.effective, lastVerifiedAt };
    const mappedAutomaticCapabilities = { ...layers.automatic, lastVerifiedAt };

    return {
      id: SqlRowReader.requiredText(row["id"], "id"),
      profileId: SqlRowReader.requiredText(row["profile_id"], "profile_id"),
      modelId: SqlRowReader.requiredText(row["model_id"], "model_id"),
      rawId: SqlRowReader.text(row["raw_model_id"]) ?? SqlRowReader.requiredText(row["model_id"], "model_id"),
      displayName: SqlRowReader.text(row["display_name"]),
      contextWindow: SqlRowReader.integer(row["context_window"]),
      isDefault: SqlRowReader.flag(row["is_default"]),
      createdAt: SqlRowReader.requiredText(row["created_at"], "created_at"),
      source: ProviderRowMapper.modelSource(row["source"]),
      discoveryStatus: ProviderRowMapper.modelDiscoveryStatus(row["discovery_status"]),
      owner: SqlRowReader.text(row["owner"]),
      metadata: ProviderRowMapper.parseMetadata(row["metadata_json"]),
      capabilities: effectiveCapabilities,
      automaticCapabilities: mappedAutomaticCapabilities,
      capabilityOverrides: layers.overrides,
      capabilityProvenance: effectiveCapabilities.provenance ?? UNKNOWN_CAPABILITY_PROFILE.provenance!,
      lastVerifiedAt,
      capabilitySource: ProviderRowMapper.capabilitySource(row["capability_source"]),
      reasoning: ProviderRowMapper.parseReasoning(row["reasoning_json"]),
      discoveredAt: SqlRowReader.text(row["discovered_at"]),
      lastSeenAt: SqlRowReader.text(row["last_seen_at"]),
    };
  }

  static toModelCacheState(row: SqlRow): ProviderModelCacheState
  {
    return {
      status: ProviderRowMapper.cacheStatus(row["status"]),
      lastAttemptedAt: SqlRowReader.text(row["last_attempted_at"]),
      lastRefreshedAt: SqlRowReader.text(row["last_refreshed_at"]),
      errorCode: SqlRowReader.text(row["error_code"]),
      errorMessage: SqlRowReader.text(row["error_message"]),
      modelCount: SqlRowReader.integer(row["model_count"]) ?? 0,
    };
  }

  private static modelSource(value: unknown): ProviderModelSource
  {
    return value === "manual" ? "manual" : "discovered";
  }

  private static parseReasoning(value: unknown): ProviderModelReasoning
  {
    const parsed = ProviderRowMapper.parseJsonRecord(value);

    return parsed === undefined ? PiReasoningConfigFactory.none() : PiReasoningConfigFactory.fromStored(parsed);
  }

  private static modelDiscoveryStatus(value: unknown): ProviderModelDiscoveryStatus
  {
    return value === "not-currently-discovered" ? "not-currently-discovered" : "current";
  }

  private static capabilitySource(value: unknown): ProviderCapabilitySource
  {
    if (
      value === "provider"
      || value === "probe"
      || value === "builtin"
      || value === "override"
      || value === "default"
      || value === "user"
    ) {
      return value;
    }

    return "unknown";
  }

  private static cacheStatus(value: unknown): ProviderModelCacheState["status"]
  {
    if (value === "refreshing" || value === "success" || value === "empty" || value === "failed") {
      return value;
    }

    return "never";
  }

  private static parseMetadata(value: unknown): ProviderModelMetadata
  {
    const parsed = ProviderRowMapper.parseJsonRecord(value);

    if (parsed === undefined) {
      return {};
    }

    const metadata: Record<string, string | number | boolean | null> = {};

    for (const [key, entry] of Object.entries(parsed)) {
      if (
        typeof entry === "string"
        || typeof entry === "number"
        || typeof entry === "boolean"
        || entry === null
      ) {
        metadata[key] = entry;
      }
    }

    return metadata;
  }

  private static parseCapabilities(value: unknown, fallback: ProviderCapabilityProfile = UNKNOWN_CAPABILITY_PROFILE): ProviderCapabilityProfile
  {
    const parsed = ProviderRowMapper.parseJsonRecord(value);

    if (parsed === undefined) {
      return fallback;
    }

    const provenance = ProviderRowMapper.parseCapabilityProvenance(parsed["provenance"]);
    const lastVerifiedAt = typeof parsed["lastVerifiedAt"] === "string" ? parsed["lastVerifiedAt"] : null;

    return CapabilityProfileNormalizer.normalize({
      profile: {
        supportsToolCalling: ProviderRowMapper.capabilityValue(parsed["supportsToolCalling"]) ?? "unknown",
        supportsImageInput: ProviderRowMapper.capabilityValue(parsed["supportsImageInput"]) ?? "unknown",
        contextWindowTokens: ProviderRowMapper.numberOrNull(parsed["contextWindowTokens"]),
        maxOutputTokens: ProviderRowMapper.numberOrNull(parsed["maxOutputTokens"]),
        notes: ProviderRowMapper.stringArray(parsed["notes"]),
        ...(provenance === undefined ? {} : { provenance }),
        lastVerifiedAt,
      },
    });
  }

  private static parseCapabilityOverrides(value: unknown): ProviderCapabilityOverrides
  {
    const parsed = ProviderRowMapper.parseJsonRecord(value);

    if (parsed === undefined) {
      return {};
    }

    const supportsToolCalling = ProviderRowMapper.capabilityValue(parsed["supportsToolCalling"]);
    const supportsImageInput = ProviderRowMapper.capabilityValue(parsed["supportsImageInput"]);
    const contextWindowTokens = ProviderRowMapper.optionalNumber(parsed["contextWindowTokens"]);
    const maxOutputTokens = ProviderRowMapper.optionalNumber(parsed["maxOutputTokens"]);

    return CapabilityOverridesNormalizer.normalize({
      ...(supportsToolCalling === undefined ? {} : { supportsToolCalling }),
      ...(supportsImageInput === undefined ? {} : { supportsImageInput }),
      ...(contextWindowTokens === undefined ? {} : { contextWindowTokens }),
      ...(maxOutputTokens === undefined ? {} : { maxOutputTokens }),
      ...(parsed["notes"] === undefined ? {} : { notes: ProviderRowMapper.stringArray(parsed["notes"]) }),
    });
  }

  private static capabilityValue(value: unknown): ProviderCapabilityValue | undefined
  {
    if (value === true || value === false) {
      return value;
    }

    if (value === "yes" || value === "no" || value === "unknown") {
      return value;
    }

    if (value === null) {
      return null;
    }

    return undefined;
  }

  private static parseCapabilityProvenance(value: unknown): ProviderCapabilityProvenanceMap | undefined
  {
    const parsed = ProviderRowMapper.parseJsonRecord(value);

    if (parsed === undefined) {
      return undefined;
    }

    return {
      supportsToolCalling: ProviderRowMapper.provenanceValue(parsed["supportsToolCalling"]),
      supportsImageInput: ProviderRowMapper.provenanceValue(parsed["supportsImageInput"]),
      contextWindowTokens: ProviderRowMapper.provenanceValue(parsed["contextWindowTokens"]),
      maxOutputTokens: ProviderRowMapper.provenanceValue(parsed["maxOutputTokens"]),
      notes: ProviderRowMapper.provenanceValue(parsed["notes"]),
    };
  }

  private static provenanceValue(value: unknown): ProviderCapabilityProvenance
  {
    const isKnownProvenance = value === "provider"
      || value === "probe"
      || value === "builtin"
      || value === "override"
      || value === "unknown";

    if (isKnownProvenance) {
      return value;
    }

    return "unknown";
  }

  private static parseJsonRecord(value: unknown): Readonly<Record<string, unknown>> | undefined
  {
    if (typeof value === "object" && value !== null) {
      return value as Readonly<Record<string, unknown>>;
    }

    if (typeof value !== "string" || value.length === 0) {
      return undefined;
    }

    try {
      const parsed: unknown = JSON.parse(value);

      return typeof parsed === "object" && parsed !== null ? (parsed as Readonly<Record<string, unknown>>) : undefined;
    } catch {
      return undefined;
    }
  }

  private static numberOrNull(value: unknown): number | null
  {
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  }

  private static optionalNumber(value: unknown): number | null | undefined
  {
    if (value === undefined) {
      return undefined;
    }

    return ProviderRowMapper.numberOrNull(value);
  }

  private static stringArray(value: unknown): readonly string[]
  {
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [];
  }
}
