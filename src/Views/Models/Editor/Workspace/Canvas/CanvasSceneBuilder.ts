import { NO_OUTLINES, NO_REVEALS } from "./Config/CanvasSceneConfig";
import type { CanvasScene } from "./Interfaces/CanvasScene";
import type { CanvasSceneInput } from "./Interfaces/CanvasSceneInput";

export class CanvasSceneBuilder
{
  static build(input: CanvasSceneInput): CanvasScene
  {
    const frames = input.frameViews.map((view) => {
      const rect = input.previewedRect(view.id, view.rect);

      return rect === view.rect ? view : { ...view, rect };
    });

    const hovers = input.tool !== "hand";
    const showsHandles = input.tool === "scale";
    const isOutline = input.tool === "outline";
    const outlines = isOutline ? input.outlines ?? NO_OUTLINES : NO_OUTLINES;
    const activeFrame = frames.find((frame) => frame.active);
    let selection: CanvasScene["selection"] = null;

    if (input.layerSelection !== null) {
      selection = {
        rect: input.layerSelection,
        handles: showsHandles && input.layerSelectionMovable,
        kind: "layers",
        outlined: outlines.selection !== null,
      };
    } else if (activeFrame !== undefined) {
      selection = { rect: activeFrame.rect, handles: showsHandles, kind: "frame" };
    }

    return {
      frames,
      camera: input.camera,
      guides: input.guides,
      selection,
      hover: hovers && outlines.hover === null ? input.hover : null,
      outlines,
      layerDrag: input.layerDrag,
      reveals: input.reveals ?? NO_REVEALS,
      rotation: input.rotation ?? null,
      drawing: input.drawing ?? null,
      measure: CanvasSceneBuilder.measure(input),
      width: input.size.width,
      height: input.size.height,
    };
  }

  private static measure(input: CanvasSceneInput): CanvasScene["measure"]
  {
    return input.measure ?? null;
  }
}
