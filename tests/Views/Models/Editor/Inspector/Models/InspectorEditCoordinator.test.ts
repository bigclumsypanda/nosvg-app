// @vitest-environment jsdom
import { describe, expect, it } from "vitest";

import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import { InspectorEditCoordinator } from "@/Views/Models/Editor/Inspector/Models/InspectorEditCoordinator";
import { makeEngine } from "@test/TransactionFixtures";

function fill(targetId: string, value: string): readonly DocumentOperation[]
{
  return [{ type: "set_property", targetId, attribute: "fill", value }];
}

describe("InspectorEditCoordinator", () => {
  it("is one coordinator per engine", () => {
    const engine = makeEngine();

    expect(InspectorEditCoordinator.for(engine)).toBe(InspectorEditCoordinator.for(engine));
    expect(InspectorEditCoordinator.for(makeEngine())).not.toBe(InspectorEditCoordinator.for(engine));
  });

  it("previews without committing and commits the whole edit as one undo step", () => {
    const engine = makeEngine();
    const coordinator = InspectorEditCoordinator.for(engine);

    coordinator.preview({ ownerKey: "a", label: "A", operations: fill("wall-body", "#111111") });
    expect(engine.previewArtwork).toContain('fill="#111111"');
    expect(engine.artwork).not.toContain('fill="#111111"');
    coordinator.preview({ ownerKey: "a", label: "A", operations: fill("wall-body", "#222222") });

    expect(coordinator.commit("a")).toBeNull();
    expect(engine.artwork).toContain('fill="#222222"');
    expect(engine.undoEntries()).toHaveLength(1);
  });

  it("commits another owner's dangling preview before a new edit instead of rejecting it", () => {
    const engine = makeEngine();
    const coordinator = InspectorEditCoordinator.for(engine);

    coordinator.preview({ ownerKey: "a", label: "A", operations: fill("wall-body", "#111111") });
    coordinator.preview({ ownerKey: "b", label: "B", operations: fill("door-panel", "#333333") });
    expect(coordinator.commit("b")).toBeNull();

    expect(engine.artwork).toContain('fill="#111111"');
    expect(engine.artwork).toContain('fill="#333333"');
    expect(engine.undoEntries()).toHaveLength(2);
  });

  it("settles an open preview before a discrete submit", () => {
    const engine = makeEngine();
    const coordinator = InspectorEditCoordinator.for(engine);

    coordinator.preview({ ownerKey: "a", label: "A", operations: fill("wall-body", "#111111") });
    coordinator.submit({ label: "B", operations: fill("door-panel", "#333333") });

    expect(engine.artwork).toContain('fill="#111111"');
    expect(engine.artwork).toContain('fill="#333333"');
  });

  it("cancels only its own preview and ignores other owners", () => {
    const engine = makeEngine();
    const coordinator = InspectorEditCoordinator.for(engine);

    coordinator.preview({ ownerKey: "a", label: "A", operations: fill("wall-body", "#111111") });
    coordinator.cancel("b");
    expect(coordinator.isEditing("a")).toBe(true);
    expect(coordinator.commit("b")).toBeNull();

    coordinator.cancel("a");
    expect(coordinator.isEditing("a")).toBe(false);
    expect(engine.previewArtwork).not.toContain('fill="#111111"');
    expect(engine.undoEntries()).toHaveLength(0);
  });

  it("commits the open preview when the pointer goes down outside its owner", () => {
    const engine = makeEngine();
    const coordinator = InspectorEditCoordinator.for(engine);
    const owner = document.createElement("div");
    owner.setAttribute("data-inspector-edit-owner", "a");
    const inside = owner.appendChild(document.createElement("span"));
    const outside = document.createElement("canvas");
    document.body.append(owner, outside);

    coordinator.preview({ ownerKey: "a", label: "A", operations: fill("wall-body", "#111111") });
    inside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(coordinator.isEditing("a")).toBe(true);

    outside.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    expect(coordinator.isEditing("a")).toBe(false);
    expect(engine.artwork).toContain('fill="#111111"');
    owner.remove();
    outside.remove();
  });

  it("reports a rejected preview and leaves the engine free", () => {
    const engine = makeEngine();
    const coordinator = InspectorEditCoordinator.for(engine);

    expect(() => coordinator.preview({ ownerKey: "a", label: "A", operations: fill("missing-node", "#111111") })).toThrow();
    expect(coordinator.isEditing("a")).toBe(false);
    expect(() => coordinator.submit({ label: "B", operations: fill("wall-body", "#222222") })).not.toThrow();
  });
});
