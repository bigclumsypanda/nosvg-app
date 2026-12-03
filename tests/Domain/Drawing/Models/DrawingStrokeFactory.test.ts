import { describe, expect, it } from "vitest";

import type { DrawingBrush } from "@/Domain/Drawing/Interfaces/DrawingBrush";
import type { DrawingStroke } from "@/Domain/Drawing/Interfaces/DrawingStroke";
import { DrawingStrokeFactory } from "@/Domain/Drawing/Models/DrawingStrokeFactory";
import { StrokeElementBuilder } from "@/Domain/Drawing/Models/StrokeElementBuilder";
import type { DrawingToolKind } from "@/Domain/Drawing/Types/DrawingToolKind";
import { drawingBrush } from "@test/DrawingFixtures";

function start(tool: DrawingToolKind, brush: DrawingBrush = drawingBrush()): DrawingStroke
{
  const stroke = DrawingStrokeFactory.create({ tool, brush, origin: { x: 0, y: 0 } });

  if (stroke === null) {
    throw new Error(`expected ${tool} to start a mark`);
  }

  return stroke;
}

describe("DrawingStrokeFactory", () => {
  it("follows the pointer exactly, however smooth the brush is", () => {
    const grown = DrawingStrokeFactory.extend(start("brush", drawingBrush({ smoothing: 0.8 })), { point: { x: 40, y: 0 } });

    expect(grown.points.at(-1)).toEqual({ x: 40, y: 0 });
  });

  it("drops a sample too close to the previous one", () => {
    const stroke = start("pen");
    const grown = DrawingStrokeFactory.extend(stroke, { point: { x: 0.2, y: 0 } });

    expect(grown).toBe(stroke);
  });

  it("fits a scribbled loop with a few curves and closes it when it ends on its start", () => {
    let stroke = DrawingStrokeFactory.create({ tool: "pen", brush: drawingBrush(), origin: { x: 100, y: 50 }, pixel: 1 });

    for (let step = 1; step <= 60; step += 1) {
      const angle = (step / 60) * Math.PI * 2 * 0.97;
      stroke = stroke === null ? null : DrawingStrokeFactory.extend(stroke, { point: { x: 50 + 50 * Math.cos(angle), y: 50 + 50 * Math.sin(angle) } });
    }

    if (stroke === null) {
      throw new Error("expected a freehand stroke");
    }

    const finished = DrawingStrokeFactory.finish(stroke, { point: { x: 99, y: 45 }, pixel: 1 });
    const data = StrokeElementBuilder.path([finished], "layer")?.attrs.find(([name]) => name === "d")?.[1] ?? "";

    expect(finished.closed).toBe(true);
    expect(data.endsWith("Z")).toBe(true);
    expect(data.match(/C/g)?.length ?? 0).toBeLessThan(10);
  });

  it.each([
    { tool: "rect" as const, constrain: true, fromCenter: false, expected: [{ x: 0, y: 0 }, { x: 30, y: 30 }] },
    { tool: "ellipse" as const, constrain: false, fromCenter: true, expected: [{ x: -30, y: -20 }, { x: 30, y: 20 }] },
    { tool: "line" as const, constrain: true, fromCenter: false, expected: [{ x: 0, y: 0 }, { x: 31.22, y: 18.03 }] },
  ])("constrains a dragged $tool (square/angle: $constrain, from center: $fromCenter)", ({ tool, constrain, fromCenter, expected }) => {
    const dragged = DrawingStrokeFactory.extend(start(tool), { point: { x: 30, y: 20 }, origin: { x: 0, y: 0 }, constrain, fromCenter });
    const rounded = dragged.points.map((point) => ({ x: Math.round(point.x * 100) / 100 + 0, y: Math.round(point.y * 100) / 100 + 0 }));

    expect(rounded).toEqual(expected);
  });

  it("fills a closed shape only when the tool asks for it", () => {
    expect(start("ellipse", drawingBrush({ filled: true, color: "#ef4444" })).paint.fill).toBe("#ef4444");
    expect(start("ellipse", drawingBrush({ filled: false })).paint.fill).toBeNull();
    expect(start("line", drawingBrush({ filled: true })).paint.fill).toBeNull();
  });

  it("starts no mark for the eraser or the text tool", () => {
    expect(DrawingStrokeFactory.create({ tool: "eraser", brush: drawingBrush(), origin: { x: 0, y: 0 } })).toBeNull();
    expect(DrawingStrokeFactory.create({ tool: "text", brush: drawingBrush(), origin: { x: 0, y: 0 } })).toBeNull();
  });

  it("refuses a label with nothing in it", () => {
    expect(DrawingStrokeFactory.createText({ brush: drawingBrush(), origin: { x: 0, y: 0 }, text: "   " })).toBeNull();
    expect(DrawingStrokeFactory.createText({ brush: drawingBrush(), origin: { x: 0, y: 0 }, text: " Note " })?.text).toBe("Note");
  });
});
