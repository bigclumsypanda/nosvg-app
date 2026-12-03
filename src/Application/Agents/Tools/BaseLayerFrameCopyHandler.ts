import type { NoSvgToolOutcome } from "../Types/NoSvgToolOutcome";

export class BaseLayerFrameCopyHandler
{
  private readonly duplicateFrame: (frameId: string) => { readonly frameId: string; readonly name: string };
  private readonly made = new Map<string, { readonly frameId: string; readonly name: string }>();

  constructor(duplicateFrame: (frameId: string) => { readonly frameId: string; readonly name: string })
  {
    this.duplicateFrame = duplicateFrame;
  }

  copy(sourceFrameId: string, operationId: unknown): NoSvgToolOutcome
  {
    const key = typeof operationId === "string" ? `${sourceFrameId}:${operationId}` : null;

    try {
      const copy = (key === null ? undefined : this.made.get(key)) ?? this.duplicateFrame(sourceFrameId);

      if (key !== null) {
        this.made.set(key, copy);
      }

      return {
        ok: true,
        summary: `copied every layer of the frame into the new frame '${copy.name}' (${copy.frameId}); edit the copy there with frameId ${copy.frameId}`,
        data: { frameId: copy.frameId, name: copy.name, sourceFrameId },
      };
    } catch (error) {
      return { ok: false, error: `duplicate_layer: ${error instanceof Error ? error.message : "the frame could not be copied"}` };
    }
  }
}
