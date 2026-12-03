import { describe, expect, it } from "vitest";

import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { LayerService } from "@/Domain/Layers/Models/LayerService";
import { SemanticTreeProjector } from "@/Domain/Layers/Models/SemanticTreeProjector";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

import type { PackTreeItem } from "@/Views/Models/Editor/Layers/Interfaces/PackTreeItem";
import { PackTreeAdapter } from "@/Views/Models/Editor/Layers/PackTreeAdapter";
import { PackTreeDropPlanner } from "@/Views/Models/Editor/Layers/PackTreeDropPlanner";
import { makeEngine } from "@test/TransactionFixtures";

function twoFrameProject()
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
  const pack = coordinator.state.packs[0];

  if (pack === undefined) {
    throw new Error("expected one pack");
  }

  const firstId = pack.frameOrder[0];

  if (firstId === undefined) {
    throw new Error("expected one frame");
  }

  FrameCrudService.createFrame(coordinator, { packId: pack.id, activeFrameId: firstId });
  const state = coordinator.state;
  const ordered = state.packs[0]?.frameOrder.map((id) => id) ?? [];

  if (ordered.length !== 2) {
    throw new Error("expected two frames");
  }

  const trees = new Map([
    [ordered[0] as string, new LayerService(makeEngine()).project()],
    [ordered[1] as string, new LayerService(makeEngine()).project()],
  ]);

  return { state, pack: state.packs[0]!, ordered, trees };
}

describe("pack tree adapter", () => {
  it("projects frames as roots with namespaced layer children", () => {
    const { state, pack, ordered, trees } = twoFrameProject();
    const items = PackTreeAdapter.project(pack, state.frames, trees);

    expect(items.map((item) => item.id)).toEqual(ordered.map((id) => PackTreeAdapter.frameNodeId(id)));
    expect(items.every((item) => item.kind === "frame")).toBe(true);

    const first = items[0]!;
    expect(first.detail).toContain("×");

    const collectLayerIds = (children: readonly PackTreeItem[] | null): (string | null)[] => {
      if (children === null) {
        return [];
      }

      return children.flatMap((child) => [child.layerId, ...collectLayerIds(child.children)]);
    };

    expect(collectLayerIds(first.children)).toContain("wall");
    expect(collectLayerIds(first.children)).not.toContain("base");
    expect(collectLayerIds(items[1]?.children ?? null)).toContain("wall");
    expect(first.children?.some((child) => child.id === PackTreeAdapter.layerNodeId(ordered[0] as string, child.layerId as string))).toBe(true);
    expect(PackTreeAdapter.matchesFilter(first, first.name)).toBe(true);
    expect(PackTreeAdapter.countFilterMatches(items, "not present")).toBe(0);
  });

  it("round-trips frame and layer node ids", () => {
    const frameNode = PackTreeAdapter.frameNodeId("abc");

    expect(PackTreeAdapter.isFrameNodeId(frameNode)).toBe(true);
    expect(PackTreeAdapter.frameIdOf(frameNode)).toBe("abc");
    expect(PackTreeAdapter.layerIdOf(frameNode)).toBeNull();

    const layerNode = PackTreeAdapter.layerNodeId("abc", "wall");

    expect(PackTreeAdapter.isFrameNodeId(layerNode)).toBe(false);
    expect(PackTreeAdapter.frameIdOf(layerNode)).toBe("abc");
    expect(PackTreeAdapter.layerIdOf(layerNode)).toBe("wall");
  });

  it("reorders frames at the root and never nests them", () => {
    const { ordered, trees } = twoFrameProject();
    const first = ordered[0];
    const second = ordered[1];

    if (first === undefined || second === undefined) {
      throw new Error("expected two frames");
    }

    const reorder = PackTreeDropPlanner.plan({
      trees,
      frameOrder: ordered,
      dragIds: [PackTreeAdapter.frameNodeId(second)],
      parentId: null,
      displayIndex: 0,
    });

    expect(reorder).toEqual({ outcome: "frame-reorder", frameIds: [second, first] });

    const nested = PackTreeDropPlanner.plan({
      trees,
      frameOrder: ordered,
      dragIds: [PackTreeAdapter.frameNodeId(second)],
      parentId: PackTreeAdapter.layerNodeId(first, "wall"),
      displayIndex: 0,
    });

    expect(nested).toEqual({ outcome: "rejected", reason: "frame-nesting" });
  });

  it("moves layers within their frame and rejects cross-frame drops", () => {
    const { ordered, trees } = twoFrameProject();
    const first = ordered[0];
    const second = ordered[1];

    if (first === undefined || second === undefined) {
      throw new Error("expected two frames");
    }

    const tree = SemanticTreeProjector.project(makeEngine().treeState());

    expect(tree.byId.has("door")).toBe(true);

    const move = PackTreeDropPlanner.plan({
      trees,
      frameOrder: ordered,
      dragIds: [PackTreeAdapter.layerNodeId(first, "door")],
      parentId: PackTreeAdapter.frameNodeId(first),
      displayIndex: 0,
    });

    expect(move.outcome).toBe("layer-move");

    if (move.outcome === "layer-move") {
      expect(move.frameId).toBe(first);
      expect(move.parentLayerId).toBe("base");
    }

    const crossFrame = PackTreeDropPlanner.plan({
      trees,
      frameOrder: ordered,
      dragIds: [PackTreeAdapter.layerNodeId(first, "door")],
      parentId: PackTreeAdapter.frameNodeId(second),
      displayIndex: 0,
    });

    expect(crossFrame).toEqual({ outcome: "rejected", reason: "cross-frame" });

    const rootDrop = PackTreeDropPlanner.plan({
      trees,
      frameOrder: ordered,
      dragIds: [PackTreeAdapter.layerNodeId(first, "door")],
      parentId: null,
      displayIndex: 1,
    });

    expect(rootDrop.outcome).toBe("rejected");
  });
});
