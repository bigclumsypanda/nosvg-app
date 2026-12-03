import type { LayerMentionTarget } from "../Interfaces/LayerMentionTarget";

export class MentionTargetId
{
  private static readonly separator = "::";

  static forLayer(frameId: string, layerId: string): string
  {
    return `${encodeURIComponent(frameId)}${MentionTargetId.separator}${encodeURIComponent(layerId)}`;
  }

  static parseLayer(id: string): LayerMentionTarget | null
  {
    const separator = id.indexOf(MentionTargetId.separator);

    if (separator <= 0 || separator >= id.length - MentionTargetId.separator.length) {
      return null;
    }

    try {
      const frameId = decodeURIComponent(id.slice(0, separator));
      const layerId = decodeURIComponent(id.slice(separator + MentionTargetId.separator.length));

      return frameId.length > 0 && layerId.length > 0 ? { frameId, layerId } : null;
    } catch {
      return null;
    }
  }
}
