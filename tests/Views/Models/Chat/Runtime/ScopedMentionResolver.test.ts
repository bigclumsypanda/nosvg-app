import { describe, expect, it } from "vitest";

import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { MentionTargetId } from "@/Application/Chat/Mentions/Models/MentionTargetId";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { ScopedMentionResolver } from "@/Views/Models/Chat/Runtime/ScopedMentionResolver";
import { makeEngine } from "@test/TransactionFixtures";

function context(): ScopedAgentRunContext
{
  const engine = makeEngine();

  return {
    projectId: "project-1",
    packId: "pack-1",
    packName: "Pack 1",
    projectRevision: 4,
    frames: [
      { id: "frame-a", packId: "pack-1", name: "Hero", width: 800, height: 600, layerCount: 2, topLayerNames: ["Door"] },
      { id: "frame-b", packId: "pack-1", name: "Side", width: 400, height: 300, layerCount: 0, topLayerNames: [] },
    ],
    engineFor: (frameId) => frameId === "frame-a" ? engine : null,
    coordinator: () => null,
  };
}

describe("ScopedMentionResolver", () => {
  it("resolves valid in-pack mentions", () => {
    const resolved = ScopedMentionResolver.resolve("compare :frame[Hero]{frameId=frame-a} and :frame[Side]{frameId=frame-b}", context());

    expect(resolved.mentionedFrameIds).toEqual(["frame-a", "frame-b"]);
    expect(resolved.rejectedIds).toEqual([]);
  });

  it("rejects forged cross-pack directives before execution", () => {
    const resolved = ScopedMentionResolver.resolve("edit :frame[Other]{frameId=frame-x}", context());

    expect(resolved.mentionedFrameIds).toEqual([]);
    expect(resolved.rejectedIds).toEqual(["frame-x"]);
  });

  it("resolves renamed frames by stable id", () => {
    const resolved = ScopedMentionResolver.resolve("edit :frame[Old name]{frameId=frame-a}", context());

    expect(resolved.mentionedFrameIds).toEqual(["frame-a"]);
  });

  it("resolves a layer to its exact frame and current semantic path", () => {
    const id = MentionTargetId.forLayer("frame-a", "door");
    const resolved = ScopedMentionResolver.resolve(`edit :layer[stale label]{name=${id}}`, context());

    expect(resolved.mentionedFrameIds).toEqual(["frame-a"]);
    expect(resolved.mentionedLayers).toEqual([{ frameId: "frame-a", layerId: "door", label: "Hero / Wall / Door" }]);
  });

  it("resolves a reference id to its current name", () => {
    const references = {
      isEnabled: () => true,
      list: () => ({
        total: 1,
        offset: 0,
        nextOffset: null,
        items: [{ id: "ref-1", name: "Bike style", description: "Chrome", mediaType: "image/png" as const, width: 1500, height: 1000, byteSize: 10, position: 0, updatedAt: "2026-09-17" }],
      }),
      load: () => null,
    };

    const resolved = ScopedMentionResolver.resolve("use :reference[Old name]{name=ref-1}", context(), references);

    expect(resolved.mentionedReferences).toEqual([{ id: "ref-1", name: "Bike style", description: "Chrome" }]);
  });

  it("resolves a file mention by id to its current name and drops an unknown one", () => {
    const logo = { id: "f1", name: "Logo.svg", mediaType: "image/svg+xml", sizeBytes: 42, sha256: "a".repeat(64), addedAt: "2026-10-16T00:00:00Z" };
    const coordinator = new ProjectTransactionCoordinator({ ...ProjectFileFactory.create({}), files: [logo] });
    const resolved = ScopedMentionResolver.resolve("use :file[old.svg]{name=f1} and :file[gone.png]{name=f9}", { ...context(), coordinator: () => coordinator });

    expect(resolved.mentionedFiles).toEqual([{ id: "f1", name: "Logo.svg", kind: "vector" }]);
    expect(resolved.rejectedIds).toEqual(["f9"]);
  });
});
