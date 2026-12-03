import { describe, expect, it } from "vitest";

import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import type { ScopedAgentRunFrame } from "@/Application/Agents/Interfaces/ScopedAgentRunFrame";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { TurnContextBuilder } from "@/Views/Models/Chat/Runtime/TurnContextBuilder";
import { makeEngine } from "@test/TransactionFixtures";

const SCOPE: AgentRunScope = { projectId: "project-1", packId: "pack-1", chatId: "chat-1", mentionedFrameIds: [], projectRevision: 1 };

function frame(id: string, name: string): ScopedAgentRunFrame
{
  return { id, packId: "pack-1", name, width: 800, height: 600, layerCount: 0, topLayerNames: [] };
}

function context(frames: readonly ScopedAgentRunFrame[]): ScopedAgentRunContext
{
  const engine = makeEngine();

  return {
    projectId: "project-1",
    packId: "pack-1",
    packName: "Icons",
    projectRevision: 1,
    frames,
    engineFor: (frameId) => frameId === "frame-a" ? engine : null,
    coordinator: () => null,
  };
}

describe("TurnContextBuilder", () => {
  it("names the only frame as the default target and lists its layers with parameter ids", () => {
    const block = TurnContextBuilder.scoped({
      context: context([frame("frame-a", "Hero")]),
      scope: SCOPE,
      mentions: { mentionedFrameIds: [], mentionedLayers: [], mentionedReferences: [], mentionedFiles: [], rejectedIds: [] },
      selectionIds: ["door"],
    });

    expect(block.startsWith("<turn-context>")).toBe(true);
    expect(block).toContain("Default frame: Hero (frame-a) - frameId may be omitted.");
    expect(block).toContain("- Hero | id frame-a | 800x600 | revision 1 | layers: Wall (wall");
    expect(block).toContain("params door-color");
    expect(block).not.toContain("House (base");
    expect(block).toContain("Selected layers: door");
  });

  it("asks for an explicit frameId when several frames are available and reports rejected mentions", () => {
    const block = TurnContextBuilder.scoped({
      context: context([frame("frame-a", "Hero"), frame("frame-b", "Side")]),
      scope: SCOPE,
      mentions: { mentionedFrameIds: [], mentionedLayers: [], mentionedReferences: [], mentionedFiles: [], rejectedIds: ["frame-x"] },
      selectionIds: [],
    });

    expect(block).toContain("Default frame: none - pass frameId to SVG tools.");
    expect(block).toContain("- Side | id frame-b | 800x600 | 0 layers");
    expect(block).toContain("Ignored mentions (not in this pack): frame-x");
    expect(block).toContain("Selected layers: none");
  });

  it("lists the project's sorting layers and each layer's own draw slot", () => {
    const engine = makeEngine();
    const coordinator = new ProjectTransactionCoordinator({ ...ProjectFileFactory.create({}), sortingLayers: [{ id: "back", name: "Back" }, { id: "default", name: "Default" }] });

    engine.submit({ source: "human", baseRevision: engine.revision, operations: [{ type: "set_layer_sorting", layerId: "wall", sortingLayer: "back", sortingOrder: 2 }] });

    const block = TurnContextBuilder.scoped({
      context: { ...context([frame("frame-a", "Hero")]), engineFor: () => engine, coordinator: () => coordinator },
      scope: SCOPE,
      mentions: { mentionedFrameIds: [], mentionedLayers: [], mentionedReferences: [], mentionedFiles: [], rejectedIds: [] },
      selectionIds: [],
    });

    expect(block).toContain("Sorting layers (back to front): Back (back), Default (default)");
    expect(block).toContain("Wall (wall, sorting back 2");
  });

  it("puts the context before the user's own words", () => {
    expect(TurnContextBuilder.attach("<turn-context>\nX\n</turn-context>", "Hello")).toBe("<turn-context>\nX\n</turn-context>\n\nHello");
  });

  it("describes exact layer and reference mention targets", () => {
    const block = TurnContextBuilder.scoped({
      context: context([frame("frame-a", "Hero")]),
      scope: { ...SCOPE, mentionedFrameIds: ["frame-a"] },
      mentions: {
        mentionedFrameIds: ["frame-a"],
        mentionedLayers: [{ frameId: "frame-a", layerId: "door", label: "Hero / Wall / Door" }],
        mentionedReferences: [{ id: "ref-1", name: "Bike style" }],
        mentionedFiles: [{ id: "f2", name: "Logo.svg", kind: "vector" }],
        rejectedIds: [],
      },
      selectionIds: [],
      referencesAvailable: true,
    });

    expect(block).toContain("Hero / Wall / Door | frameId frame-a | layerId door");
    expect(block).toContain('Bike style | referenceId ref-1 | get_reference name "Bike style"');
    expect(block).toContain("Logo.svg | fileId f2 | vector");
  });

  it("leaves the project's file library out (the agent searches it itself)", () => {
    const logo = { id: "f1", name: "Logo.svg", mediaType: "image/svg+xml", sizeBytes: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00Z" };
    const coordinator = new ProjectTransactionCoordinator({ ...ProjectFileFactory.create({}), files: [logo] });

    const block = TurnContextBuilder.scoped({
      context: { ...context([frame("frame-a", "Hero")]), coordinator: () => coordinator },
      scope: SCOPE,
      mentions: { mentionedFrameIds: [], mentionedLayers: [], mentionedReferences: [], mentionedFiles: [], rejectedIds: [] },
      selectionIds: [],
    });

    expect(block).not.toContain("Logo.svg");
  });
});
