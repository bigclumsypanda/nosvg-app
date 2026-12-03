import type { DocumentOperation } from "../Types/DocumentOperation";

export class LayerMetadataPatchValidator
{
  static issue(patch: Extract<DocumentOperation, { type: "set_layer_metadata" }>): string | null
  {
    if (patch.description !== undefined && patch.description !== null && patch.description.length > 2000) {
      return "description is too long";
    }

    if (patch.tags !== undefined && (patch.tags.length > 64 || patch.tags.some((tag) => tag.length > 128))) {
      return "tags are too many or too long";
    }

    const flags = Object.entries(patch.flags ?? {});

    if (flags.length > 32 || flags.some(([name, value]) => name.length === 0 || name.length > 64 || typeof value !== "string" || value.length > 4096)) {
      return "flags are too many or too long";
    }

    return null;
  }
}
