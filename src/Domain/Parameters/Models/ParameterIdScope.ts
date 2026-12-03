import type { LayerMetadata } from "@/Domain/Document/Interfaces/LayerMetadata";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

import { MAX_PARAMETER_ID_LENGTH } from "../Config/ParameterAttributeSets";
import type { DuplicateParameterId } from "../Interfaces/DuplicateParameterId";
import type { ParameterIdRename } from "../Interfaces/ParameterIdRename";

// One id namespace per frame manifest: the native save gate rejects the whole frame on any repeated id.
export class ParameterIdScope
{
  static collectIds(manifest: NoSvgManifest, exceptLayerId?: string): Set<string>
  {
    return new Set(ParameterIdScope.locateIds(manifest, exceptLayerId).keys());
  }

  static locateIds(manifest: NoSvgManifest, exceptLayerId?: string): Map<string, string>
  {
    const located = new Map<string, string>();

    for (const layerId of Object.keys(manifest.layers)) {
      if (layerId === exceptLayerId) {
        continue;
      }

      const layer = manifest.layers[layerId];

      if (layer === undefined) {
        continue;
      }

      for (const parameter of layer.params ?? []) {
        if (!located.has(parameter.id)) {
          located.set(parameter.id, layerId);
        }
      }
    }

    return located;
  }

  static findDuplicates(manifest: NoSvgManifest): readonly DuplicateParameterId[]
  {
    const seen = new Map<string, string>();
    const duplicates: DuplicateParameterId[] = [];

    for (const layerId of ParameterIdScope.sortedLayerIds(manifest)) {
      const layer = manifest.layers[layerId];

      if (layer === undefined) {
        continue;
      }

      for (const [index, parameter] of (layer.params ?? []).entries()) {
        const first = seen.get(parameter.id);

        if (first === undefined) {
          seen.set(parameter.id, layerId);
        } else {
          duplicates.push({ layerId, index, id: parameter.id, firstLayerId: first });
        }
      }
    }

    return duplicates;
  }

  static uniqueId(baseId: string, scopeSuffix: string, taken: ReadonlySet<string>): string
  {
    const cleanBase = ParameterIdScope.sanitize(baseId);
    const cleanSuffix = ParameterIdScope.sanitize(scopeSuffix);
    const maxStem = MAX_PARAMETER_ID_LENGTH - 2;
    let stem = `${cleanBase}.${cleanSuffix}`;

    if (stem.length > maxStem) {
      const keepSuffix = Math.min(cleanSuffix.length, 24);
      const keepBase = Math.max(1, maxStem - 1 - keepSuffix);

      stem = `${cleanBase.slice(0, keepBase)}.${cleanSuffix.slice(-keepSuffix)}`;
    }

    if (!taken.has(stem)) {
      return stem;
    }

    for (let counter = 2; counter < 100000; counter += 1) {
      const counterSuffix = `.${counter}`;
      const candidate = stem.slice(0, MAX_PARAMETER_ID_LENGTH - counterSuffix.length) + counterSuffix;

      if (!taken.has(candidate)) {
        return candidate;
      }
    }

    throw new Error(`parameter id namespace is exhausted for '${baseId}'`);
  }

  static repair(manifest: NoSvgManifest): { readonly manifest: NoSvgManifest; readonly renames: readonly ParameterIdRename[] }
  {
    const taken = ParameterIdScope.collectIds(manifest);
    const seen = new Set<string>();
    const renames: ParameterIdRename[] = [];
    const repaired = new Map<string, LayerMetadata>();

    for (const layerId of ParameterIdScope.sortedLayerIds(manifest)) {
      const layer = manifest.layers[layerId];

      if (layer === undefined) {
        continue;
      }

      repaired.set(layerId, {
        ...layer,
        params: (layer.params ?? []).map((parameter, index) => {
          if (!seen.has(parameter.id)) {
            seen.add(parameter.id);

            return parameter;
          }

          const to = ParameterIdScope.uniqueId(parameter.id, layerId, taken);

          taken.add(to);
          seen.add(to);
          renames.push({ layerId, index, from: parameter.id, to });

          return { ...parameter, id: to };
        }),
      });
    }

    const layers: Record<string, LayerMetadata> = {};

    for (const layerId of Object.keys(manifest.layers)) {
      const layer = repaired.get(layerId) ?? manifest.layers[layerId];

      if (layer !== undefined) {
        layers[layerId] = layer;
      }
    }

    return { manifest: { ...manifest, layers }, renames };
  }

  private static sortedLayerIds(manifest: NoSvgManifest): string[]
  {
    return Object.keys(manifest.layers).sort();
  }

  private static sanitize(value: string): string
  {
    const cleaned = value.replace(/[^A-Za-z0-9._-]/g, "-").replace(/^[^A-Za-z0-9]+/, "");

    return cleaned.length === 0 ? "param" : cleaned;
  }
}
