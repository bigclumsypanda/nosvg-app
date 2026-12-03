import type { ProviderProfileRecord } from "@/Application/Persistence/Interfaces/ProviderProfileRecord";
import { PiProviderModelInputFactory } from "@/Application/Providers/Pi/Models/PiProviderModelInputFactory";
import type { ModelsDevCatalog } from "@/Application/Providers/Pi/Types/ModelsDevCatalog";
import type { ModelsDevModelMetadata } from "@/Application/Providers/Pi/Types/ModelsDevModelMetadata";
import { ProviderProfileMapper } from "@/Application/Providers/Profiles/ProviderProfileMapper";
import { PiProviderFactories } from "../Config/PiProviderFactories";
import type { PiProviderRegistryDependencies } from "../Interfaces/PiProviderRegistryDependencies";
import { PiProviderBuilder } from "./PiProviderBuilder";

export class PiModelsDevEnricher
{
  static async catalog(dependencies: PiProviderRegistryDependencies, modelsDevId: string | undefined): Promise<ModelsDevCatalog | null>
  {
    if (dependencies.modelCatalog === undefined || modelsDevId === undefined) {
      return null;
    }

    return dependencies.modelCatalog.load();
  }

  static metadata(catalog: ModelsDevCatalog | null, modelsDevId: string | undefined, catalogModelIds: ReadonlySet<string>, modelId: string): ModelsDevModelMetadata | null
  {
    if (catalog === null || modelsDevId === undefined || catalogModelIds.has(modelId)) {
      return null;
    }

    return catalog.get(modelsDevId)?.get(modelId) ?? null;
  }

  static async enrichManual(dependencies: PiProviderRegistryDependencies, record: ProviderProfileRecord): Promise<void>
  {
    const profile = ProviderProfileMapper.fromRecord(record);
    const modelsDevId = PiProviderFactories.modelsDevId(profile.baseUrl);

    const [catalog, knownModelIds, rows] = await Promise.all([
      PiModelsDevEnricher.catalog(dependencies, modelsDevId),
      PiProviderBuilder.catalogModelIds(profile),
      dependencies.repository.listModels(record.id),
    ]);

    let changed = false;

    for (const row of rows) {
      const enrichment = row.source === "manual" ? PiModelsDevEnricher.metadata(catalog, modelsDevId, knownModelIds, row.modelId) : null;

      if (enrichment !== null) {
        await dependencies.repository.upsertModel(PiProviderModelInputFactory.cataloged(row, enrichment));
        changed = true;
      }
    }

    if (changed) {
      await dependencies.registrar.register(record.id);
    }
  }
}
