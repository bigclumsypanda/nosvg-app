import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export class ParameterIdOwners
{
  static collect(manifest: NoSvgManifest, exceptLayerId: string | null): ReadonlyMap<string, string>
  {
    const owners = new Map<string, string>();

    for (const [layerId, layer] of Object.entries(manifest.layers)) {
      if (layerId === exceptLayerId) {
        continue;
      }

      for (const parameter of layer.params ?? []) {
        owners.set(parameter.id, layerId);
      }
    }

    return owners;
  }
}
