import type { Api, Model } from "@earendil-works/pi-ai";

import { PI_CATALOG_SIBLING } from "../Config/PiCatalogSiblingConfig";

export class PiCatalogSibling
{
  static of(catalog: readonly Model<Api>[], modelId: string): Model<Api> | undefined
  {
    const target = PiCatalogSibling.parse(modelId);
    const candidates = catalog.filter((model) => !PiCatalogSibling.parse(model.id).dated);
    const sameFamily = candidates.filter((model) => PiCatalogSibling.parse(model.id).family === target.family);
    const sameBrand = candidates.filter((model) => PiCatalogSibling.parse(model.id).brand === target.brand);

    return PiCatalogSibling.newest(sameFamily.length > 0 ? sameFamily : sameBrand);
  }

  private static newest(models: readonly Model<Api>[]): Model<Api> | undefined
  {
    let best: Model<Api> | undefined;

    for (const model of models) {
      if (best === undefined || PiCatalogSibling.compare(PiCatalogSibling.parse(model.id).version, PiCatalogSibling.parse(best.id).version) > 0) {
        best = model;
      }
    }

    return best;
  }

  private static compare(left: readonly number[], right: readonly number[]): number
  {
    for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
      const difference = (left[index] ?? 0) - (right[index] ?? 0);

      if (difference !== 0) {
        return difference;
      }
    }

    return 0;
  }

  private static parse(modelId: string): { readonly brand: string; readonly family: string; readonly version: readonly number[]; readonly dated: boolean }
  {
    const tokens = modelId.toLowerCase().split(PI_CATALOG_SIBLING.separator).filter((token) => token.length > 0);
    const words = tokens.filter((token) => !PI_CATALOG_SIBLING.number.test(token));
    const numbers = tokens.filter((token) => PI_CATALOG_SIBLING.number.test(token));

    return {
      brand: words[0] ?? "",
      family: words.join("-"),
      version: numbers.filter((token) => token.length < PI_CATALOG_SIBLING.dateDigits).map(Number),
      dated: numbers.some((token) => token.length >= PI_CATALOG_SIBLING.dateDigits),
    };
  }
}
