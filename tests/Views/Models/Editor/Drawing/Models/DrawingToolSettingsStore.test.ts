import { describe, expect, it } from "vitest";

import { DRAWING_TOOL_PRESETS } from "@/Domain/Drawing/Config/DrawingBrushDefaults";
import { DrawingToolSettingsStore } from "@/Views/Models/Editor/Drawing/Models/DrawingToolSettingsStore";

describe("DrawingToolSettingsStore", () => {
  it("changes only the tool that was edited", () => {
    const patched = DrawingToolSettingsStore.patch(DrawingToolSettingsStore.initial(), "pen", { width: 12 });

    expect(patched.pen.width).toBe(12);
    expect(patched.eraser.width).toBe(DRAWING_TOOL_PRESETS.eraser.width);
  });

  it("ignores the color, which every tool shares", () => {
    const initial = DrawingToolSettingsStore.initial();
    const patched = DrawingToolSettingsStore.patch(initial, "pen", { color: "#ef4444" });

    expect(patched.pen).toEqual(initial.pen);
  });

  it("puts one tool back to its preset without touching the others", () => {
    const edited = DrawingToolSettingsStore.patch(DrawingToolSettingsStore.patch(DrawingToolSettingsStore.initial(), "pen", { width: 40 }), "brush", { opacity: 0.1 });
    const reset = DrawingToolSettingsStore.reset(edited, "pen");

    expect(reset.pen).toEqual(DRAWING_TOOL_PRESETS.pen);
    expect(reset.brush.opacity).toBe(0.1);
  });

  it("reports whether a tool still carries its preset", () => {
    const initial = DrawingToolSettingsStore.initial();

    expect(DrawingToolSettingsStore.isDefault(initial, "airbrush")).toBe(true);
    expect(DrawingToolSettingsStore.isDefault(DrawingToolSettingsStore.patch(initial, "airbrush", { softness: 1 }), "airbrush")).toBe(false);
  });
});
