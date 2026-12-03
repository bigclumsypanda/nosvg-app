import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export class ManifestRecordBookkeeper
{
  static add(manifest: NoSvgManifest, ids: readonly string[]): NoSvgManifest
  {
    const layers = { ...manifest.layers };
    let changed = false;

    for (const id of ids) {
      if (layers[id] === undefined) {
        layers[id] = { name: id };
        changed = true;
      }
    }

    return changed ? { ...manifest, layers } : manifest;
  }

  static remove(manifest: NoSvgManifest, ids: readonly string[]): NoSvgManifest
  {
    const layers = { ...manifest.layers };
    let changed = false;

    for (const id of ids) {
      if (layers[id] !== undefined) {
        delete layers[id];
        changed = true;
      }
    }

    return changed ? { ...manifest, layers } : manifest;
  }

  static reconcile(manifest: NoSvgManifest, oldManaged: readonly string[], newManaged: readonly string[]): NoSvgManifest
  {
    const oldSet = new Set(oldManaged);
    const newSet = new Set(newManaged);
    const vanished = oldManaged.filter((id) => !newSet.has(id));
    const appeared = newManaged.filter((id) => !oldSet.has(id));
    let manifestAfter = ManifestRecordBookkeeper.remove(manifest, vanished);
    manifestAfter = ManifestRecordBookkeeper.add(manifestAfter, appeared);

    return manifestAfter;
  }
}
