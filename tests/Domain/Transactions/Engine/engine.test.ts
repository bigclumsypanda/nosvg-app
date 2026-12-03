import { describe, expect, it } from "vitest";

import { AgentEditLockedError } from "@/Domain/Transactions/Engine/Models/AgentEditLockedError";
import { EngineBusyError } from "@/Domain/Transactions/Engine/Models/EngineBusyError";
import { GestureCoalescer } from "@/Domain/Transactions/Engine/Models/GestureCoalescer";
import { StaleRevisionError } from "@/Domain/Transactions/Engine/Models/StaleRevisionError";
import { SvgSubtreeRejectedError } from "@/Domain/Transactions/Engine/Models/SvgSubtreeRejectedError";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";
import { OperationError } from "@/Domain/Transactions/Operations/Models/OperationError";
import { TransactionIdFactory } from "@/Domain/Transactions/Transaction/Models/TransactionIdFactory";
import type { TransactionId } from "@/Domain/Transactions/Transaction/Types/TransactionId";
import { FIXTURE_ARTWORK, makeEngine } from "@test/TransactionFixtures";

const t = (overrides: Partial<Parameters<TransactionEngine["submit"]>[0]> = {}) => ({
  source: "ai" as const,
  baseRevision: 1,
  operations: [
    {
      type: "set_property" as const,
      targetId: "wall-body",
      attribute: "fill",
      value: "#ff0000",
    },
  ],
  ...overrides,
});

function atHead(engine: TransactionEngine, overrides: Partial<Parameters<TransactionEngine["submit"]>[0]> = {})
{
  return engine.submit(t({ baseRevision: engine.revision, ...overrides }));
}

describe("transaction engine — commit", () => {
  it("synthesizes an editable Base root for a layerless document", () => {
    const manifest = makeEngine().manifest;

    const engine = new TransactionEngine({
      manifest: { ...manifest, layers: {} },
      artwork: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"></svg>',
      preview: null,
      references: {},
    });

    expect(engine.manifest.layers).toEqual({ base: { name: "House" } });
    expect(engine.artwork).toContain('<g data-nosvg-id="base" id="base"');
  });

  it("adds an editable Base root when every existing root is locked", () => {
    const source = makeEngine();

    const manifest = {
      ...source.manifest,
      layers: { ...source.manifest.layers, wall: { name: "Wall", locked: true } },
    };

    const engine = new TransactionEngine({
      manifest,
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    expect(engine.manifest.layers["base"]?.name).toBe("House");
    expect(engine.manifest.layers["base"]?.locked).toBeUndefined();
    expect(engine.artwork).toContain('data-nosvg-id="base"');
  });

  it("keeps an editable Base root even when every other layer is locked", () => {
    const source = makeEngine();

    const manifest = {
      ...source.manifest,
      layers: { wall: { name: "Wall" } },
    };

    const engine = new TransactionEngine({
      manifest,
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_locked", layerId: "wall", locked: true }],
    });

    expect(engine.revision).toBe(2);
    expect(engine.manifest.layers["base"]?.locked).toBeUndefined();
    expect(engine.manifest.layers["wall"]?.locked).toBe(true);
  });

  it("commits a validated transaction at a new monotonic revision", () => {
    const engine = makeEngine();
    const result = engine.submit(t());
    expect(result.revision).toBe(2);
    expect(result.source).toBe("ai");
    expect(result.summary).toBe("Changed wall-body fill");
    expect(result.affectedIds).toEqual(["wall-body"]);
    expect(engine.revision).toBe(2);
    expect(engine.artwork).toContain('fill="#ff0000"');
  });

  it("summarizes naming a layer added in the same transaction as part of the add", () => {
    const engine = makeEngine();

    const result = atHead(engine, {
      operations: [
        { type: "add_subtree", parentId: "base", index: null, subtreeXml: '<g data-nosvg-id="sun" id="sun"><circle r="4"/></g>' },
        { type: "rename_layer", layerId: "sun", name: "Sun" },
        { type: "rename_layer", layerId: "door", name: "Front door" },
      ],
    });

    expect(result.summary).toBe("Added sun, Renamed Door to Front door");
    expect(engine.manifest.layers["sun"]?.name).toBe("Sun");
  });

  it("rejects a stale base revision with a structured conflict and zero mutation", () => {
    const engine = makeEngine();
    engine.submit(t({ baseRevision: 1 }));

    let caught: unknown;

    try {
      engine.submit(t({ baseRevision: 1 }));
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StaleRevisionError);
    const stale = caught as StaleRevisionError;
    expect(stale.baseRevision).toBe(1);
    expect(stale.currentRevision).toBe(2);
    expect(engine.revision).toBe(2);
    expect(engine.artwork).toContain('fill="#ff0000"');
  });

  it("rejects invalid operations without mutating anything", () => {
    const engine = makeEngine();

    expect(() =>
      engine.submit(t({
        operations: [
          { type: "set_property", targetId: "wall-body", attribute: "path-data", value: "x" },
        ],
      }))
    ).toThrow(OperationError);

    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("rejects operations referencing missing targets", () => {
    const engine = makeEngine();

    expect(() =>
      engine.submit(t({
        operations: [{ type: "delete_subtree", targetId: "does-not-exist" }],
      }))
    ).toThrow(OperationError);

    expect(engine.revision).toBe(1);
  });

  it("rejects moves into the moved node's own descendant", () => {
    const engine = makeEngine();

    expect(() =>
      engine.submit(t({
        operations: [{ type: "reparent", targetId: "wall", newParentId: "door", index: 0 }],
      }))
    ).toThrow(/own descendant/);

    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("rejects groups spanning different parents", () => {
    const engine = makeEngine();

    expect(() =>
      engine.submit(t({
        operations: [
          {
            type: "group",
            childIds: ["door", "window-glass"],
            groupId: "mixed-group",
            groupName: "Mixed",
          },
        ],
      }))
    ).toThrow(/share one parent/);

    expect(engine.revision).toBe(1);
  });

  it("rejects duplicate managed ids and colliding group ids", () => {
    const engine = makeEngine();

    expect(() =>
      engine.submit(t({
        operations: [
          {
            type: "add_subtree",
            parentId: "door",
            index: null,
            subtreeXml: '<rect data-nosvg-id="door-panel" id="dup" width="1" height="1"/>',
          },
        ],
      }))
    ).toThrow(/duplicate/);

    expect(() =>
      engine.submit(t({
        operations: [
          { type: "group", childIds: ["door"], groupId: "windows", groupName: "Clash" },
        ],
      }))
    ).toThrow(/already exists/);

    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("rejects groups whose ids resolve to the same element", () => {
    const engine = makeEngine();

    engine.submit(t({
      operations: [
        {
          type: "add_subtree",
          parentId: "door",
          index: null,
          subtreeXml: '<rect data-nosvg-id="twin" id="twin-svg" width="1" height="1"/>',
        },
      ],
    }));

    expect(() =>
      engine.submit(t({
        baseRevision: engine.revision,
        operations: [
          { type: "group", childIds: ["twin", "twin-svg"], groupId: "g2", groupName: "G" },
        ],
      }))
    ).toThrow(/distinct elements/);
  });

  it("mirrors canvas viewBox edits onto the SVG root", () => {
    const engine = makeEngine();

    engine.submit(t({
      operations: [
        {
          type: "set_canvas",
          canvas: { viewBox: { minX: 0, minY: 0, width: 200, height: 200 } },
        },
      ],
    }));

    expect(engine.artwork).toContain('viewBox="0 0 200 200"');
    expect(engine.manifest.canvas.viewBox).toEqual({ minX: 0, minY: 0, width: 200, height: 200 });
  });

  it("auto-creates minimal records for manifest-less managed ids", () => {
    const base = makeEngine();
    const layers = { ...base.manifest.layers };
    delete layers["door"];

    const engine = new TransactionEngine({
      manifest: { ...base.manifest, layers },
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    engine.submit(t({ operations: [{ type: "rename_layer", layerId: "door", name: "Front" }] }));
    expect(engine.manifest.layers["door"]?.name).toBe("Front");

    expect(() =>
      engine.submit(t({
        baseRevision: engine.revision,
        operations: [{ type: "rename_layer", layerId: "ghost", name: "Ghost" }],
      }))
    ).toThrow(/not found/);
  });
});

describe("transaction engine — idempotency", () => {
  it("replays an already committed execution id without double-applying", () => {
    const engine = makeEngine();
    const idempotencyId = "tool-call-123";
    const first = engine.submit(t({ idempotencyId }));
    expect(first.deduplicated).toBe(false);
    expect(first.revision).toBe(2);

    const replay = engine.submit(t({ idempotencyId }));
    expect(replay.deduplicated).toBe(true);
    expect(replay.revision).toBe(2);
    expect(replay.transactionId).toBe(first.transactionId);
    expect(replay.summary).toBe(first.summary);
    expect(engine.revision).toBe(2);
    expect(engine.undoEntries()).toHaveLength(1);
  });

  it("distinguishes different execution ids even for identical payloads", () => {
    const engine = makeEngine();
    const a = atHead(engine, { idempotencyId: "call-a" });
    const b = atHead(engine, { idempotencyId: "call-b" });
    expect(a.revision).toBe(2);
    expect(b.revision).toBe(3);
    expect(engine.undoEntries()).toHaveLength(2);
  });

  it("replay after undo returns the original result without mutating", () => {
    const engine = makeEngine();
    const first = engine.submit(t({ idempotencyId: "tool-undone" }));
    expect(first.revision).toBe(2);
    engine.undo();
    expect(engine.revision).toBe(3);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);

    const replay = engine.submit(t({ idempotencyId: "tool-undone" }));
    expect(replay.deduplicated).toBe(true);
    expect(replay.revision).toBe(2);
    expect(engine.revision).toBe(3);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("bounds the idempotency registry, evicting the oldest entries", () => {
    const engine = makeEngine();

    for (let index = 0; index < 260; index++) {
      atHead(engine, { idempotencyId: `call-${index}` });
    }

    const replayOld = atHead(engine, { idempotencyId: "call-0" });
    expect(replayOld.deduplicated).toBe(false);
    const replayRecent = atHead(engine, { idempotencyId: "call-259" });
    expect(replayRecent.deduplicated).toBe(true);
  });
});

describe("transaction engine — undo/redo", () => {
  it("undo restores the canonical-equivalent prior state at a new revision", () => {
    const engine = makeEngine();
    engine.submit(t());
    const after = engine.artwork;
    expect(after).toContain('fill="#ff0000"');

    const undone = engine.undo();
    expect(undone.revision).toBe(3);
    expect(engine.revision).toBe(3);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);

    const redone = engine.redo();
    expect(redone.revision).toBe(4);
    expect(engine.artwork).toBe(after);
  });

  it("every operation type round-trips through apply → undo → redo", () => {
    const cases: Array<{
      name: string;
      ops: Parameters<TransactionEngine["submit"]>[0]["operations"];
    }> = [
      {
        name: "add_subtree",
        ops: [
          {
            type: "add_subtree",
            parentId: "door",
            index: null,
            subtreeXml: '<rect data-nosvg-id="door-handle" id="door-handle" cx="50" cy="50" r="4" fill="#d4af37"/>',
          },
        ],
      },
      {
        name: "replace_subtree",
        ops: [
          {
            type: "replace_subtree",
            targetId: "door-panel",
            subtreeXml: '<rect data-nosvg-id="door-panel" id="door-panel" x="40" y="40" width="30" height="60" fill="#5a3a1b"/>',
          },
        ],
      },
      { name: "delete_subtree", ops: [{ type: "delete_subtree", targetId: "window-glass" }] },
      { name: "rename_layer", ops: [{ type: "rename_layer", layerId: "door", name: "Main door" }] },
      {
        name: "set_visibility",
        ops: [{ type: "set_visibility", targetId: "windows", visible: false }],
      },
      { name: "set_locked", ops: [{ type: "set_locked", layerId: "door", locked: true }] },
      {
        name: "reorder",
        ops: [{ type: "reorder", targetId: "door", parentId: "wall", index: 0 }],
      },
      {
        name: "reparent",
        ops: [{ type: "reparent", targetId: "window-glass", newParentId: "door", index: 0 }],
      },
      {
        name: "group",
        ops: [
          {
            type: "group",
            childIds: ["door", "windows"],
            groupId: "wall-group",
            groupName: "Wall group",
          },
        ],
      },
      {
        name: "ungroup",
        ops: [
          { type: "group", childIds: ["door"], groupId: "tmp-group", groupName: "Tmp" },
          { type: "ungroup", groupId: "tmp-group" },
        ],
      },
      {
        name: "set_parameter",
        ops: [
          {
            type: "set_parameter",
            layerId: "door",
            parameterId: "door-color",
            value: "#123456",
          },
        ],
      },
      {
        name: "set_property",
        ops: [
          { type: "set_property", targetId: "door-panel", attribute: "stroke", value: "#000000" },
        ],
      },
      {
        name: "set_transform",
        ops: [{ type: "set_transform", targetId: "door", transform: "translate(10, 0)" }],
      },
      {
        name: "set_canvas",
        ops: [{ type: "set_canvas", canvas: { width: 200, height: 200 } }],
      },
      {
        name: "set_document_name",
        ops: [{ type: "set_document_name", name: "Renamed house" }],
      },
      {
        name: "system_replace",
        ops: [
          {
            type: "system_replace",
            manifest: makeEngine().manifest,
            artwork: FIXTURE_ARTWORK.replace('fill="#e8dcc8"', 'fill="#ffffff"'),
            preview: null,
            references: {},
          },
        ],
      },
    ];

    for (const { name, ops } of cases) {
      const engine = makeEngine();
      const before = { artwork: engine.artwork, manifest: engine.manifest };
      const committed = engine.submit({ source: "human", baseRevision: 1, operations: ops });
      expect(committed.revision, `${name}: commits`).toBe(2);
      const changed = { artwork: engine.artwork, manifest: engine.manifest };

      const undone = engine.undo();
      expect(undone.revision, `${name}: undo bumps`).toBe(3);
      expect(engine.artwork, `${name}: undo artwork`).toBe(before.artwork);
      expect(engine.manifest, `${name}: undo manifest`).toEqual(before.manifest);

      const redone = engine.redo();
      expect(redone.revision, `${name}: redo bumps`).toBe(4);
      expect(engine.artwork, `${name}: redo artwork`).toBe(changed.artwork);
      expect(engine.manifest, `${name}: redo manifest`).toEqual(changed.manifest);
    }
  });

  it("a new edit after undo clears the redo branch", () => {
    const engine = makeEngine();
    engine.submit(t());
    engine.undo();
    expect(engine.canRedo).toBe(true);

    atHead(engine, {
      operations: [
        { type: "set_property", targetId: "door-panel", attribute: "opacity", value: "0.5" },
      ],
    });

    expect(engine.canRedo).toBe(false);
    expect(() => engine.redo()).toThrow(/nothing to redo/);
  });

  it("undo/redo produce events in deterministic order", () => {
    const engine = makeEngine();
    const events: string[] = [];
    engine.subscribe((event) => events.push(event.type));
    atHead(engine);

    atHead(engine, {
      operations: [{ type: "set_transform", targetId: "door", transform: "rotate(45)" }],
    });

    engine.undo();
    engine.redo();
    expect(events).toEqual(["committed", "committed", "undone", "redone"]);
  });

  it("a throwing listener neither fails the commit nor starves others", () => {
    const engine = makeEngine();
    const seen: string[] = [];

    engine.subscribe(() => {
      throw new Error("observer blew up");
    });

    engine.subscribe((event) => seen.push(event.type));
    const result = atHead(engine);
    expect(result.revision).toBe(2);
    expect(seen).toEqual(["committed"]);
  });

  it("undo twice then redo twice returns to the original state", () => {
    const engine = makeEngine();
    const initial = engine.artwork;
    atHead(engine);

    atHead(engine, {
      operations: [{ type: "set_transform", targetId: "door", transform: "rotate(45)" }],
    });

    engine.undo();
    engine.undo();
    expect(engine.artwork).toBe(initial);
    engine.redo();
    engine.redo();
    expect(engine.artwork).toContain("rotate(45)");
  });
});

describe("transaction engine — gestures and coalescing", () => {
  it("a continuous gesture commits one coalesced undo step", () => {
    const engine = makeEngine();
    const before = engine.artwork;
    engine.beginGesture({ gestureId: "drag-door", kind: "drag" });

    let preview = engine.gestureUpdate({
      gestureId: "drag-door",
      operation: { type: "set_transform", targetId: "door", transform: "translate(1, 0)" },
    });

    expect(preview).toContain("translate(1, 0)");
    expect(engine.revision).toBe(1);

    for (const step of [2, 3, 4]) {
      preview = engine.gestureUpdate({
        gestureId: "drag-door",
        operation: { type: "set_transform", targetId: "door", transform: `translate(${step}, 0)` },
      });
    }

    expect(preview).toContain("translate(4, 0)");
    expect(engine.revision).toBe(1);

    const committed = engine.endGesture({
      gestureId: "drag-door",
      commit: { source: "human", idempotencyId: "gesture-1" },
    });

    expect(committed.revision).toBe(2);
    expect(engine.artwork).toContain("translate(4, 0)");
    expect(engine.undoEntries()).toHaveLength(1);

    const undone = engine.undo();
    expect(undone.summary).toBe("Undo: Transformed door");
    expect(engine.artwork).toBe(before);
    expect(engine.revision).toBe(3);
  });

  it("cancelling a gesture discards the preview without committing", () => {
    const engine = makeEngine();
    engine.beginGesture({ gestureId: "scrub-color", kind: "color" });

    engine.gestureUpdate({
      gestureId: "scrub-color",
      operation: {
        type: "set_property",
        targetId: "wall-body",
        attribute: "fill",
        value: "#00ff00",
      },
    });

    engine.cancelGesture("scrub-color");
    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
    expect(engine.undoEntries()).toHaveLength(0);
  });

  it("rejects other mutations while a gesture is open", () => {
    const engine = makeEngine();
    engine.beginGesture({ gestureId: "g", kind: "drag" });
    expect(() => engine.submit(t())).toThrow(EngineBusyError);
    expect(() => engine.undo()).toThrow(EngineBusyError);
    expect(() => engine.beginGesture({ gestureId: "g2", kind: "drag" })).toThrow(EngineBusyError);

    engine.gestureUpdate({
      gestureId: "g",
      operation: { type: "set_transform", targetId: "door", transform: "translate(1, 0)" },
    });

    engine.endGesture({ gestureId: "g", commit: { source: "human" } });
    expect(engine.revision).toBe(2);
  });

  it("an empty gesture fails without wedging the engine", () => {
    const engine = makeEngine();
    engine.beginGesture({ gestureId: "empty", kind: "drag" });
    expect(() => engine.endGesture({ gestureId: "empty", commit: { source: "human" } })).toThrow(/at least one operation/);
    engine.beginGesture({ gestureId: "next", kind: "drag" });

    engine.gestureUpdate({
      gestureId: "next",
      operation: { type: "set_transform", targetId: "door", transform: "translate(1, 0)" },
    });

    engine.endGesture({ gestureId: "next", commit: { source: "human" } });
    expect(engine.revision).toBe(2);
  });

  it("a duplicate retry during a gesture replays instead of reporting busy", () => {
    const engine = makeEngine();
    const first = engine.submit(t({ idempotencyId: "tool-9" }));
    expect(first.revision).toBe(2);
    engine.beginGesture({ gestureId: "g", kind: "drag" });
    const replay = engine.submit(t({ idempotencyId: "tool-9" }));
    expect(replay.deduplicated).toBe(true);
    expect(replay.revision).toBe(2);
    expect(engine.revision).toBe(2);
    engine.cancelGesture("g");
  });

  it("coalesces consecutive same-target micro-updates", () => {
    const coalesced = GestureCoalescer.coalesce([
      { type: "set_transform", targetId: "door", transform: "translate(1, 0)" },
      { type: "set_transform", targetId: "door", transform: "translate(2, 0)" },
      { type: "set_property", targetId: "wall-body", attribute: "fill", value: "#111111" },
      { type: "set_property", targetId: "wall-body", attribute: "fill", value: "#222222" },
      { type: "set_visibility", targetId: "windows", visible: false },
      { type: "set_visibility", targetId: "windows", visible: true },
    ]);

    expect(coalesced).toEqual([
      { type: "set_transform", targetId: "door", transform: "translate(2, 0)" },
      { type: "set_property", targetId: "wall-body", attribute: "fill", value: "#222222" },
      { type: "set_visibility", targetId: "windows", visible: true },
    ]);
  });
});

describe("transaction engine — multi-op transactions and races", () => {
  it("a grouped multi-op transaction is one atomic, undoable unit", () => {
    const engine = makeEngine();

    engine.submit(t({
      operations: [
        { type: "rename_layer", layerId: "door", name: "Front door" },
        {
          type: "set_parameter",
          layerId: "door",
          parameterId: "door-color",
          value: "#ff8800",
        },
      ],
    }));

    expect(engine.revision).toBe(2);
    expect(engine.manifest.layers["door"]?.name).toBe("Front door");
    const param = engine.manifest.layers["door"]?.params?.find((p) => p.id === "door-color");
    expect(param?.current).toBe("#ff8800");
    expect(engine.undoEntries()).toHaveLength(1);

    engine.undo();
    expect(engine.manifest.layers["door"]?.name).toBe("Door");

    expect(
      engine.manifest.layers["door"]?.params?.find((p) => p.id === "door-color")?.current
        ?? engine.manifest.layers["door"]?.params?.find((p) => p.id === "door-color")?.default,
    ).toBe("#6b4a2b");
  });

  it("model-on-N vs user-N+1: each atomic commit stays valid and undoable", () => {
    const engine = makeEngine();

    engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [{ type: "set_locked", layerId: "door", locked: true }],
    });

    expect(() => engine.submit(t({ baseRevision: 1 }))).toThrow(StaleRevisionError);
    const modelCommit = atHead(engine);
    expect(modelCommit.revision).toBe(3);
    engine.undo();
    expect(engine.manifest.layers["door"]?.locked).toBe(true);
    engine.undo();
    expect(engine.manifest.layers["door"]?.locked ?? false).toBe(false);
  });

  it("a partially completed multi-tool turn does not roll back earlier commits", () => {
    const engine = makeEngine();

    engine.submit({
      source: "ai",
      baseRevision: 1,
      operations: [
        { type: "set_property", targetId: "door-panel", attribute: "fill", value: "#111111" },
      ],
    });

    expect(() =>
      engine.submit({
        source: "ai",
        baseRevision: 1,
        operations: [{ type: "delete_subtree", targetId: "windows" }],
      })
    ).toThrow(StaleRevisionError);

    expect(engine.artwork).toContain('fill="#111111"');
    expect(engine.revision).toBe(2);
    engine.undo();
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });
});

describe("transaction engine — history bounds", () => {
  it("pruning removes the oldest entries without corrupting current state", () => {
    const engine = makeEngine({ maxHistoryEntries: 3 });
    const states: string[] = [];

    for (let step = 0; step < 6; step++) {
      atHead(engine, {
        source: "human",
        operations: [
          {
            type: "set_property",
            targetId: "wall-body",
            attribute: "fill",
            value: `#00000${step}`,
          },
        ],
      });

      states.push(engine.artwork);
    }

    expect(engine.revision).toBe(7);
    expect(engine.artwork).toBe(states[5]!);

    const pruned = engine.undoEntries();
    expect(pruned.length).toBeGreaterThan(0);
    expect(pruned.length).toBeLessThanOrEqual(3);

    for (let step = 0; step < pruned.length; step++) {
      engine.undo();
    }

    expect(engine.artwork.length).toBeGreaterThan(0);
    expect(engine.revision).toBeGreaterThan(7);
  });

  it("a large subtree replacement does not unboundedly grow memory", () => {
    const engine = makeEngine({ maxHistoryBytes: 1024 });
    const bigSubtree = `<g data-nosvg-id="big" id="big">${'<rect width="10" height="10"/>'.repeat(500)}</g>`;

    engine.submit({
      source: "system",
      baseRevision: 1,
      operations: [{ type: "replace_subtree", targetId: "windows", subtreeXml: bigSubtree }],
    });

    engine.submit({
      source: "human",
      baseRevision: 2,
      operations: [{ type: "set_property", targetId: "big", attribute: "opacity", value: "0.5" }],
    });

    expect(engine.revision).toBe(3);
    expect(engine.artwork).toContain('data-nosvg-id="big"');
    expect(engine.undoEntries().length).toBeGreaterThanOrEqual(1);
  });

  it("a tiny op with a huge retained delta (deleting a large subtree) is byte-accounted", () => {
    const engine = makeEngine({ maxHistoryBytes: 25_000 });
    const huge = `<g data-nosvg-id="huge" id="huge">${'<rect width="10" height="10"/>'.repeat(800)}</g>`;

    engine.submit({
      source: "system",
      baseRevision: 1,
      operations: [{ type: "add_subtree", parentId: null, index: null, subtreeXml: huge }],
    });

    engine.submit({
      source: "human",
      baseRevision: 2,
      operations: [{ type: "delete_subtree", targetId: "huge" }],
    });

    expect(engine.artwork).not.toContain('data-nosvg-id="huge"');
    expect(engine.undoEntries().length).toBeLessThanOrEqual(1);
    engine.undo();
    expect(engine.artwork).toContain('data-nosvg-id="huge"');
  });

  it("history_pruned events are emitted after eviction", () => {
    const engine = makeEngine({ maxHistoryEntries: 2 });
    const events: string[] = [];
    engine.subscribe((event) => events.push(event.type));

    for (let step = 0; step < 5; step++) {
      atHead(engine, {
        source: "human",
        operations: [
          {
            type: "set_property",
            targetId: "wall-body",
            attribute: "fill",
            value: `#00000${step}`,
          },
        ],
      });
    }

    expect(events.filter((type) => type === "history_pruned").length).toBeGreaterThan(0);
  });
});

describe("transaction engine — subtree sanitization gate", () => {
  it("the built-in guard rejects active content in add/replace payloads", () => {
    const engine = makeEngine();
    const payload = '<g data-nosvg-id="door"><script>hack()</script><rect width="1" height="1"/></g>';

    expect(() =>
      engine.submit({
        source: "ai",
        baseRevision: 1,
        operations: [{ type: "add_subtree", parentId: null, index: null, subtreeXml: payload }],
      })
    ).toThrow(SvgSubtreeRejectedError);

    expect(() =>
      engine.submit({
        source: "ai",
        baseRevision: 1,
        operations: [
          {
            type: "replace_subtree",
            targetId: "door",
            subtreeXml: '<g onclick="x()"><rect width="1" height="1"/></g>',
          },
        ],
      })
    ).toThrow(SvgSubtreeRejectedError);

    expect(engine.revision).toBe(1);
    expect(engine.artwork).toBe(FIXTURE_ARTWORK);
  });

  it("the built-in guard rejects animation elements and external references", () => {
    const engine = makeEngine();

    for (
      const payload of [
        '<g data-nosvg-id="x"><set attributeName="opacity" to="0"/></g>',
        '<g data-nosvg-id="x"><discard/></g>',
        '<image href="https://evil.example/x.png" width="1" height="1"/>',
        '<image href="data:text/html,<p>hi</p>" width="1" height="1"/>',
      ]
    ) {
      expect(() =>
        engine.submit({
          source: "ai",
          baseRevision: 1,
          operations: [{ type: "add_subtree", parentId: null, index: null, subtreeXml: payload }],
        })
      ).toThrow(SvgSubtreeRejectedError);
    }

    expect(engine.revision).toBe(1);
  });

  it("the built-in guard allows safe subtree payloads", () => {
    const engine = makeEngine();

    const result = engine.submit({
      source: "ai",
      baseRevision: 1,
      operations: [
        {
          type: "add_subtree",
          parentId: "door",
          index: null,
          subtreeXml: '<circle data-nosvg-id="knob" cx="5" cy="5" r="2" fill="#d4af37"/>',
        },
      ],
    });

    expect(result.revision).toBe(2);
    expect(engine.artwork).toContain('data-nosvg-id="knob"');
  });
});

describe("transaction engine — summaries", () => {
  it("generates concise deterministic summaries without model prose", () => {
    const engine = makeEngine();

    const result = engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        {
          type: "replace_subtree",
          targetId: "door-panel",
          subtreeXml: '<rect data-nosvg-id="door-panel" width="1" height="1"/>',
        },
      ],
      label: "make the door narrower and darker",
    });

    expect(result.summary).toBe("Replaced door-panel");
    expect(result.summary).not.toContain("narrower");
  });

  it("multi-operation transactions join distinct summaries", () => {
    const engine = makeEngine();

    const result = engine.submit({
      source: "human",
      baseRevision: 1,
      operations: [
        { type: "set_parameter", layerId: "door", parameterId: "door-color", value: "#000000" },
        { type: "set_parameter", layerId: "door", parameterId: "door-opacity", value: 0.5 },
      ],
    });

    expect(result.summary).toContain("Changed Door color");
    expect(result.summary).toContain("Changed Door opacity");
  });
});

describe("transaction engine — ids", () => {
  it("accepts caller-supplied transaction ids", () => {
    const engine = makeEngine();
    const id: TransactionId = TransactionIdFactory.create();
    const result = engine.submit(t({ id }));
    expect(result.transactionId).toBe(id);
  });
});

describe("transaction engine — canonical state is immutable outside commits", () => {
  it("treeState hands out deeply frozen live refs", () => {
    const engine = makeEngine();
    const { artwork, manifest } = engine.treeState();
    expect(Object.isFrozen(manifest)).toBe(true);
    expect(Object.isFrozen(artwork.root)).toBe(true);

    expect(() => {
      (manifest.layers as Record<string, unknown>)["door"] = { name: "Hacked" };
    }).toThrow();

    expect(engine.manifest.layers["door"]?.name).toBe("Door");
  });

  it("stays frozen across commits and undo", () => {
    const engine = makeEngine();
    atHead(engine);
    engine.undo();
    expect(Object.isFrozen(engine.treeState().manifest)).toBe(true);
    expect(Object.isFrozen(engine.treeState().artwork.root)).toBe(true);
  });
});

describe("agent lock", () => {
  it("refuses agent commits with the lock reason while the user's own commits go through", () => {
    const engine = makeEngine();
    const events: string[] = [];
    engine.subscribe((event) => events.push(event.type));
    engine.agentGate.lock("the user is editing this frame");

    const rename = (source: "ai" | "human") => engine.submit({ source, baseRevision: engine.revision, operations: [{ type: "rename_layer", layerId: "door", name: source }] });

    expect(() => rename("ai")).toThrow(AgentEditLockedError);
    expect(events).toEqual(["agent_refused"]);
    expect(rename("human").revision).toBe(2);

    engine.agentGate.lock(null);
    expect(rename("ai").revision).toBe(3);
  });
});
