import type { ModelsDevCatalog } from "@/Application/Providers/Pi/Types/ModelsDevCatalog";
import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";

import { ModelsDevReasoningOptions } from "./ModelsDevReasoningOptions";

export class ModelsDevCatalogParser
{
  static parse(text: string, providerIds: ReadonlySet<string>): ModelsDevCatalog
  {
    const root = ModelsDevCatalogParser.record(ModelsDevCatalogParser.decode(text));
    const providers = new Map<string, ReadonlyMap<string, ModelsDevModelMetadata>>();

    if (root === null) {
      return providers;
    }

    for (const providerId of providerIds) {
      const models = ModelsDevCatalogParser.providerModels(root[providerId]);

      if (models.size > 0) {
        providers.set(providerId, models);
      }
    }

    return providers;
  }

  private static decode(text: string): unknown
  {
    try {
      const parsed: unknown = JSON.parse(text);

      return parsed;
    } catch {
      return null;
    }
  }

  private static providerModels(value: unknown): ReadonlyMap<string, ModelsDevModelMetadata>
  {
    const models = new Map<string, ModelsDevModelMetadata>();
    const provider = ModelsDevCatalogParser.record(value);
    const entries = provider === null ? null : ModelsDevCatalogParser.record(provider["models"]);

    if (entries === null) {
      return models;
    }

    for (const [modelId, entry] of Object.entries(entries)) {
      const metadata = ModelsDevCatalogParser.modelMetadata(entry);

      if (metadata !== null) {
        models.set(modelId, metadata);
      }
    }

    return models;
  }

  private static modelMetadata(value: unknown): ModelsDevModelMetadata | null
  {
    const record = ModelsDevCatalogParser.record(value);

    if (record === null) {
      return null;
    }

    const limit = ModelsDevCatalogParser.record(record["limit"]);

    return {
      name: ModelsDevCatalogParser.text(record["name"]),
      reasoning: record["reasoning"] === true,
      reasoningLevels: ModelsDevReasoningOptions.levels(record["reasoning_options"]),
      contextWindow: limit === null ? null : ModelsDevCatalogParser.positiveNumber(limit["context"]),
      maxOutputTokens: limit === null ? null : ModelsDevCatalogParser.positiveNumber(limit["output"]),
      imageInput: ModelsDevCatalogParser.inputModalities(record["modalities"]).includes("image"),
    };
  }

  private static inputModalities(value: unknown): readonly string[]
  {
    const modalities = ModelsDevCatalogParser.record(value);
    const input = modalities === null ? null : modalities["input"];

    if (!Array.isArray(input)) {
      return [];
    }

    return input.filter((entry): entry is string => typeof entry === "string");
  }

  private static record(value: unknown): Readonly<Record<string, unknown>> | null
  {
    return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Readonly<Record<string, unknown>> : null;
  }

  private static text(value: unknown): string | null
  {
    return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
  }

  private static positiveNumber(value: unknown): number | null
  {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
  }
}
