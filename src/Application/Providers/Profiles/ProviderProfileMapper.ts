import type { ProviderProfileInput } from "@/Application/Persistence/Interfaces/ProviderProfileInput";
import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import type { ProviderProfile } from "@/Application/Ports/Interfaces/ProviderProfile";
import { CODEX_BASE_URL } from "@/Application/Providers/Pi/Config/PiFixedProviderEndpoints";

import type { ProviderProfileDraft } from "../Interfaces/ProviderProfileDraft";
import { ProviderBaseUrl } from "./ProviderBaseUrl";

export class ProviderProfileMapper
{
  static fromRecord(record: ProviderProfileRecord): ProviderProfile
  {
    const isLocalEndpoint = record.providerType === "local";
    const isCustomEndpoint = record.providerType === "openai-compatible";
    let endpointMode: ProviderProfile["endpointMode"];

    if (isLocalEndpoint) {
      endpointMode = "local";
    } else if (isCustomEndpoint) {
      endpointMode = "custom";
    } else {
      endpointMode = "hosted";
    }

    return {
      id: record.id,
      name: record.name,
      kind: record.providerType,
      // Profiles saved before the address was normalized (an endpoint URL as base) must keep working as they are.
      baseUrl: ProviderBaseUrl.normalized(record.providerType, record.baseUrl),
      endpointMode,
    };
  }

  static toRecord(input: ProviderProfileInput): ProviderProfileRecord
  {
    return {
      id: input.id,
      name: input.name,
      providerType: input.providerType,
      baseUrl: input.baseUrl,
      isDefault: input.isDefault === true,
      createdAt: input.createdAt ?? input.updatedAt,
      updatedAt: input.updatedAt,
    };
  }

  static input(draft: ProviderProfileDraft, profileId: string, existing: ProviderProfileRecord | null, updatedAt: string): ProviderProfileInput
  {
    const baseUrl = draft.kind === "codex" ? CODEX_BASE_URL : ProviderBaseUrl.normalized(draft.kind, draft.baseUrl);

    return {
      id: profileId,
      name: draft.name.trim(),
      providerType: draft.kind,
      baseUrl,
      isDefault: draft.isDefault ?? existing?.isDefault ?? false,
      ...(existing?.createdAt === undefined ? {} : { createdAt: existing.createdAt }),
      updatedAt,
    };
  }
}
