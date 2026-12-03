import { describe, expect, it } from "vitest";

import { EDITOR_LAYOUT_DEFAULTS } from "@/Views/Models/Editor/Layout/Config/EditorLayoutDefaults";
import { EditorLayout } from "@/Views/Models/Editor/Layout/EditorLayout";

describe("EditorLayout", () => {
  it("round-trips pane sizes and the preview/chat split", () => {
    const layout = { layersSize: 26, inspectorSize: 24, previewSize: 62 } as const;

    expect(EditorLayout.decode(EditorLayout.encode(layout), { width: 1280, height: 1000 })).toEqual(layout);
  });

  it("clamps stored sizes into what a narrow viewport can hold and drops unknown fields", () => {
    const restored = EditorLayout.decode({
      panels: {
        layers: { size: 99, collapsed: false },
        inspector: { size: -20 },
        preview: { size: 1 },
        chat: { collapsed: false },
      },
    }, { width: 640, height: 400 });

    expect(restored.layersSize).toBeGreaterThanOrEqual(23);
    expect(restored.inspectorSize).toBeGreaterThanOrEqual(28);
    expect(restored.previewSize).toBeLessThanOrEqual(76);

    expect(EditorLayout.encode(restored)).toEqual({
      panels: {
        layers: { size: restored.layersSize },
        inspector: { size: restored.inspectorSize },
        preview: { size: restored.previewSize },
      },
    });
  });

  it("uses documented defaults when the preference row is missing", () => {
    expect(EditorLayout.decode(null)).toEqual(EditorLayout.clamp(EDITOR_LAYOUT_DEFAULTS));
  });

  it("hands panel sizes to react-resizable-panels as percent strings, never bare numbers it would read as pixels", () => {
    expect(EditorLayout.panelPercentage(24.5)).toBe("24.5%");
    expect(EditorLayout.panelPercentage(100)).toBe("100%");
  });
});
