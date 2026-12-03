import type { PiProviderModelSummary } from "@/Application/Providers/Pi/Types/PiProviderModelSummary";
import { SearchTextNormalizer } from "@/Shared/Lib/Models/SearchTextNormalizer";

export class PiModelListFilter
{
  static filter(models: readonly PiProviderModelSummary[], query: string): readonly PiProviderModelSummary[]
  {
    const needle = SearchTextNormalizer.normalize(query);

    if (needle === "") {
      return models;
    }

    return models.filter((model) => SearchTextNormalizer.searchableText(model.id, model.name).includes(needle));
  }
}
