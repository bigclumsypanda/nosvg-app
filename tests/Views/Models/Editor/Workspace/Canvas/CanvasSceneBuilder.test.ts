import { describe, expect, it } from "vitest";

import { CanvasSceneBuilder } from "@/Views/Models/Editor/Workspace/Canvas/CanvasSceneBuilder";
import type { CanvasMeasure } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/CanvasMeasure";
import type { CanvasSceneInput } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/CanvasSceneInput";
import type { LayerContourPart } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/LayerContourPart";

const SILHOUETTE: readonly LayerContourPart[] = [{ path: {} as Path2D, filled: true, strokeWidth: 0, clips: [] }];

const FRAME = { id: "f1", name: "Frame", rect: { x: 0, y: 0, width: 10, height: 10 }, background: { mode: "transparent" as const }, artwork: "<svg/>", active: true };

function input(overrides: Partial<CanvasSceneInput>): CanvasSceneInput
{
  return {
    frameViews: [FRAME],
    size: { width: 100, height: 100 },
    tool: "select",
    camera: { zoom: 1, pan: { x: 0, y: 0 } },
    previewedRect: (_id, committed) => committed,
    guides: [],
    layerSelection: null,
    layerSelectionMovable: true,
    hover: null,
    layerDrag: null,
    ...overrides,
  };
}

describe("CanvasSceneBuilder", () => {
  it("boxes the layer selection without handles for the select tool", () => {
    const rect = { x: 1, y: 1, width: 2, height: 2 };

    expect(CanvasSceneBuilder.build(input({ layerSelection: rect })).selection).toEqual({ rect, handles: false, kind: "layers", outlined: false });
  });

  it("gives handles to the layer selection only with the scale tool", () => {
    const rect = { x: 1, y: 1, width: 2, height: 2 };

    expect(CanvasSceneBuilder.build(input({ tool: "scale", layerSelection: rect })).selection).toEqual({ rect, handles: true, kind: "layers", outlined: false });
    expect(CanvasSceneBuilder.build(input({ tool: "scale", layerSelection: rect, layerSelectionMovable: false })).selection?.handles).toBe(false);
    expect(CanvasSceneBuilder.build(input({ tool: "move", layerSelection: rect })).selection?.handles).toBe(false);
  });

  it("falls back to the active frame, which only the scale tool may resize", () => {
    expect(CanvasSceneBuilder.build(input({ tool: "move" })).selection?.kind).toBe("frame");
    expect(CanvasSceneBuilder.build(input({ tool: "scale" })).selection).toEqual({ rect: FRAME.rect, handles: true, kind: "frame" });
    expect(CanvasSceneBuilder.build(input({ tool: "move" })).selection?.handles).toBe(false);
  });

  it("lets a traced contour replace the selection box and the hover box", () => {
    const rect = { x: 1, y: 1, width: 2, height: 2 };
    const outlines = { hover: SILHOUETTE, selection: SILHOUETTE };
    const scene = CanvasSceneBuilder.build(input({ tool: "outline", layerSelection: rect, hover: FRAME.rect, outlines }));

    expect(scene.selection).toEqual({ rect, handles: false, kind: "layers", outlined: true });
    expect(scene.hover).toBeNull();
    expect(scene.outlines).toBe(outlines);
  });

  it("falls back to the boxes when a layer has no traceable contour", () => {
    const rect = { x: 1, y: 1, width: 2, height: 2 };
    const scene = CanvasSceneBuilder.build(input({ tool: "outline", layerSelection: rect, hover: FRAME.rect, outlines: { hover: null, selection: null } }));

    expect(scene.selection?.outlined).toBe(false);
    expect(scene.hover).toEqual(FRAME.rect);
  });

  it("ignores contours supplied while another tool is active", () => {
    const outlines = { hover: SILHOUETTE, selection: SILHOUETTE };

    expect(CanvasSceneBuilder.build(input({ tool: "select", outlines })).outlines).toEqual({ hover: null, selection: null });
  });

  it("shows neither handles nor hover for the hand tool", () => {
    expect(CanvasSceneBuilder.build(input({ tool: "hand", hover: FRAME.rect })).selection?.handles).toBe(false);
    expect(CanvasSceneBuilder.build(input({ tool: "hand", hover: FRAME.rect })).hover).toBeNull();
  });

  it("keeps a layer selection boxed with its size badge while the hand tool pans", () => {
    const rect = { x: 1, y: 1, width: 2, height: 2 };

    expect(CanvasSceneBuilder.build(input({ tool: "hand", layerSelection: rect })).selection).toEqual({ rect, handles: false, kind: "layers", outlined: false });
  });

  it("applies live gesture rects", () => {
    const moved = { x: 5, y: 5, width: 10, height: 10 };

    expect(CanvasSceneBuilder.build(input({ previewedRect: () => moved })).frames[0]?.rect).toEqual(moved);
  });

  it("passes the rulers through, and has none without them", () => {
    const target = { x: 1, y: 1, width: 2, height: 2 };
    const measure: CanvasMeasure = { space: { rect: FRAME.rect, viewBox: { minX: 0, minY: 0, width: 10, height: 10 } }, target };

    expect(CanvasSceneBuilder.build(input({ measure })).measure).toBe(measure);
    expect(CanvasSceneBuilder.build(input({})).measure).toBeNull();
  });

  it("keeps measuring the selected layer with the hand tool", () => {
    const measure: CanvasMeasure = { space: { rect: FRAME.rect, viewBox: { minX: 0, minY: 0, width: 10, height: 10 } }, target: FRAME.rect };

    expect(CanvasSceneBuilder.build(input({ tool: "hand", measure })).measure).toBe(measure);
  });
});
