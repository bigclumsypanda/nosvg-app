import { describe, expect, it } from "vitest";

import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { CanvasFrameView } from "@/Views/Models/Editor/Workspace/Canvas/Interfaces/CanvasFrameView";
import { LiveFramePreviewOverlay } from "@/Views/Models/Editor/Workspace/Canvas/LiveFramePreviewOverlay";

const project = ProjectFileFactory.create({});
const frame = project.frames[0]!;
const VIEWS: readonly CanvasFrameView[] = [{ id: frame.id, name: frame.name, rect: frame.rect, background: frame.background, artwork: "<svg>committed</svg>", active: true }];

describe("LiveFramePreviewOverlay", () => {
  it("paints the live preview over the committed raster of its frame", () => {
    const views = LiveFramePreviewOverlay.apply(VIEWS, project.frames, { frameId: frame.id, content: frame.content, markup: "<svg>live</svg>" });

    expect(views[0]?.artwork).toBe("<svg>live</svg>");
  });

  it("drops the preview once the frame holds newer committed content", () => {
    const stale = { frameId: frame.id, content: { ...frame.content }, markup: "<svg>live</svg>" };

    expect(LiveFramePreviewOverlay.apply(VIEWS, project.frames, stale)).toBe(VIEWS);
    expect(LiveFramePreviewOverlay.apply(VIEWS, project.frames, null)).toBe(VIEWS);
  });
});
