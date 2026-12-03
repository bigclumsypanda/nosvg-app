import { describe, expect, it } from "vitest";

import { RASTER_EXPORT_LIMITS } from "@/Application/Documents/Config/RasterExportLimits";
import { LayeredExportPlanner } from "@/Application/Documents/Export/Layered/LayeredExportPlanner";
import { RasterExportValidationError } from "@/Application/Documents/Export/RasterExportValidationError";
import type { DocumentSnapshot } from "@/Application/Documents/Interfaces/DocumentSnapshot";
import type { LayeredExportNode } from "@/Application/Documents/Interfaces/LayeredExportNode";
import { MockDocumentStore } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

function snapshot(artwork: string, layers: Record<string, { name: string; locked?: boolean }>): DocumentSnapshot
{
  return {
    id: "123e4567-e89b-12d3-a456-426614174000" as DocumentSnapshot["id"],
    revision: 3,
    manifest: MockDocumentStore.createManifest({ document: { name: "House" }, layers }),
    artwork,
    preview: null,
    references: {},
  };
}

function rasterLeaves(nodes: readonly LayeredExportNode[]): Extract<LayeredExportNode, { kind: "raster" }>[]
{
  const leaves: Extract<LayeredExportNode, { kind: "raster" }>[] = [];

  for (const node of nodes) {
    if (node.kind === "raster") {
      leaves.push(node);

      continue;
    }

    leaves.push(...rasterLeaves(node.children));
  }

  return leaves;
}

const NESTED_ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <g data-nosvg-id="house" id="house">
    <rect id="house-body" x="10" y="10" width="180" height="180" fill="#eee"/>
    <g data-nosvg-id="door" id="door"><rect id="door-panel" x="80" y="100" width="40" height="90" fill="#835"/></g>
    <g data-nosvg-id="windows" id="windows">
      <g data-nosvg-id="window-1" id="window-1"><rect id="glass-1" x="20" y="30" width="30" height="30" fill="#bde"/></g>
      <g data-nosvg-id="window-2" id="window-2"><rect id="glass-2" x="150" y="30" width="30" height="30" fill="#bde"/></g>
    </g>
  </g>
</svg>`;

describe("layered export planner", () => {
  it("preserves nested semantic groups with paint order", () => {
    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(NESTED_ARTWORK, {
        house: { name: "House" },
        door: { name: "Door" },
        windows: { name: "Windows" },
        "window-1": { name: "Window 1" },
        "window-2": { name: "Window 2" },
      }),
      layerIds: ["house"],
    });

    expect(plan.revision).toBe(3);
    expect(plan.roots).toHaveLength(1);

    const house = plan.roots[0]!;

    expect(house.kind).toBe("group");
    expect(house.name).toBe("House");

    if (house.kind !== "group") {
      return;
    }

    expect(house.children.map((child) => child.name)).toEqual(["House — artwork", "Door", "Windows"]);

    const windows = house.children[2]!;

    expect(windows.kind).toBe("group");

    if (windows.kind !== "group") {
      return;
    }

    expect(windows.children.map((child) => child.name)).toEqual(["Window 1", "Window 2"]);
  });

  it("normalizes parent plus selected descendant without duplication", () => {
    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(NESTED_ARTWORK, {
        house: { name: "House" },
        door: { name: "Door" },
        windows: { name: "Windows" },
        "window-1": { name: "Window 1" },
        "window-2": { name: "Window 2" },
      }),
      layerIds: ["house", "door"],
    });

    expect(plan.layerIds).toEqual(["house"]);

    const leaves = rasterLeaves(plan.roots);
    const doorFragments = leaves.filter((leaf) => leaf.sourceLayerId === "door");
    const houseFragments = leaves.filter((leaf) => leaf.sourceLayerId === "house");

    expect(doorFragments).toHaveLength(1);
    expect(doorFragments[0]!.fragmentSvg).toContain("door-panel");
    expect(doorFragments[0]!.fragmentSvg).not.toContain("house-body");

    for (const fragment of houseFragments) {
      expect(fragment.fragmentSvg).not.toContain("door-panel");
    }
  });

  it("keeps parent-owned artwork separate from child pixels", () => {
    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(NESTED_ARTWORK, {
        house: { name: "House" },
        door: { name: "Door" },
        windows: { name: "Windows" },
        "window-1": { name: "Window 1" },
        "window-2": { name: "Window 2" },
      }),
      layerIds: ["house"],
    });

    const house = plan.roots[0]!;

    expect(house.kind).toBe("group");

    if (house.kind !== "group") {
      return;
    }

    const artwork = house.children[0]!;

    expect(artwork.kind).toBe("raster");
    expect(artwork.name).toBe("House — artwork");

    if (artwork.kind !== "raster") {
      return;
    }

    expect(artwork.fragmentSvg).toContain("house-body");
    expect(artwork.fragmentSvg).not.toContain("door-panel");
    expect(artwork.fragmentSvg).not.toContain("glass-1");
  });

  it("preserves primitive, child and primitive interleaving in paint order", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="panel" id="panel">
        <rect id="back" x="0" y="0" width="100" height="100" fill="#111"/>
        <g data-nosvg-id="badge" id="badge"><rect id="badge-rect" x="10" y="10" width="20" height="20" fill="#e33"/></g>
        <rect id="front" x="0" y="0" width="100" height="20" fill="#eee"/>
      </g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, { panel: { name: "Panel" }, badge: { name: "Badge" } }),
      layerIds: ["panel"],
    });

    const panel = plan.roots[0]!;

    expect(panel.kind).toBe("group");

    if (panel.kind !== "group") {
      return;
    }

    expect(panel.children.map((child) => child.name)).toEqual(["Panel — artwork", "Badge", "Panel — artwork"]);

    const [back, badge, front] = panel.children;

    expect(back?.kind).toBe("raster");
    expect(badge?.kind).toBe("raster");
    expect(front?.kind).toBe("raster");

    if (back?.kind !== "raster" || front?.kind !== "raster" || badge?.kind !== "raster") {
      return;
    }

    expect(back.fragmentSvg).toContain('id="back"');
    expect(back.fragmentSvg).not.toContain('id="front"');
    expect(back.fragmentSvg).not.toContain("badge-rect");
    expect(front.fragmentSvg).toContain('id="front"');
    expect(front.fragmentSvg).not.toContain('id="back"');
    expect(badge.fragmentSvg).toContain("badge-rect");
  });

  it("bakes transforms with inherited presentation and shared defs", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
      <defs><linearGradient id="door-paint"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient></defs>
      <g transform="translate(10 5)" opacity="0.8">
        <g data-nosvg-id="door" id="door" transform="scale(2)"><rect id="door-body" x="10" y="10" width="20" height="30" fill="url(#door-paint)"/></g>
      </g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, { door: { name: "Door" } }),
      layerIds: ["door"],
    });

    expect(plan.roots).toHaveLength(1);

    const door = plan.roots[0]!;

    expect(door.kind).toBe("raster");

    if (door.kind !== "raster") {
      return;
    }

    expect(door.fragmentSvg).toContain("door-body");
    expect(door.fragmentSvg).toContain("door-paint");
    expect(door.fragmentSvg).toContain("opacity");
  });

  it("flattens group opacity, filters and masks with structured warnings", () => {
    const cases = [
      { attr: `opacity="0.5"`, code: "flatten.compositing" },
      { attr: `filter="url(#soft)"`, code: "flatten.compositing" },
      { attr: `mask="url(#fade)"`, code: "flatten.compositing" },
      { attr: `clip-path="url(#cut)"`, code: "flatten.compositing" },
    ];

    for (const { attr, code } of cases) {
      const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
        <defs>
          <filter id="soft"><feGaussianBlur stdDeviation="2"/></filter>
          <mask id="fade"><rect x="0" y="0" width="100" height="100" fill="#fff"/></mask>
          <clipPath id="cut"><rect x="0" y="0" width="50" height="50"/></clipPath>
        </defs>
        <g data-nosvg-id="card" id="card" ${attr}>
          <rect id="card-back" x="0" y="0" width="100" height="100" fill="#123"/>
          <g data-nosvg-id="stamp" id="stamp"><rect id="stamp-rect" x="10" y="10" width="20" height="20" fill="#e33"/></g>
        </g>
      </svg>`;

      const plan = LayeredExportPlanner.plan({
        snapshot: snapshot(artwork, { card: { name: "Card" }, stamp: { name: "Stamp" } }),
        layerIds: ["card"],
      });

      expect(plan.roots).toHaveLength(1);

      const card = plan.roots[0]!;

      expect(card.kind).toBe("raster");

      const warning = plan.warnings.find((item) => item.layerId === "card");

      expect(warning?.code).toBe(code);
      expect(warning?.message).toContain("Card");
    }
  });

  it("keeps hidden artwork pixels while exporting hidden state", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="shown" id="shown"><rect id="shown-rect" x="0" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="ghost" id="ghost" display="none"><rect id="ghost-rect" x="20" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="faded" id="faded" visibility="hidden"><rect id="faded-rect" x="40" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="stage" id="stage"><g display="none"><g data-nosvg-id="nested" id="nested"><rect id="nested-rect" x="60" y="0" width="10" height="10"/></g></g></g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, {
        shown: { name: "Shown" },
        ghost: { name: "Ghost" },
        faded: { name: "Faded" },
        stage: { name: "Stage" },
        nested: { name: "Nested" },
      }),
      layerIds: ["shown", "ghost", "faded", "nested"],
    });

    const byId = new Map(plan.roots.map((root) => [root.sourceLayerId, root]));

    expect(byId.get("shown")?.visible).toBe(true);
    expect(byId.get("ghost")?.visible).toBe(false);
    expect(byId.get("faded")?.visible).toBe(false);
    expect(byId.get("nested")?.visible).toBe(false);

    for (const [id, rectId] of [["ghost", "ghost-rect"], ["faded", "faded-rect"], ["nested", "nested-rect"]] as const) {
      const node = byId.get(id)!;

      expect(node.kind).toBe("raster");

      if (node.kind !== "raster") {
        continue;
      }

      expect(node.fragmentSvg).toContain(rectId);
      expect(node.fragmentSvg).not.toContain('display="none"');
      expect(node.fragmentSvg).not.toContain('visibility="hidden"');
    }
  });

  it("builds one composite fragment with true document visibility", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="shown" id="shown"><rect id="shown-rect" x="0" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="ghost" id="ghost" display="none"><rect id="ghost-rect" x="20" y="0" width="10" height="10"/></g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, { shown: { name: "Shown" }, ghost: { name: "Ghost" } }),
      layerIds: ["shown", "ghost"],
    });

    expect(plan.compositeFragmentSvg).toContain("shown-rect");
    expect(plan.compositeFragmentSvg).toContain("ghost-rect");
    expect(plan.compositeFragmentSvg).toContain('display="none"');
  });

  it("survives locked metadata and keeps document paint order stable", () => {
    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(NESTED_ARTWORK, {
        house: { name: "House" },
        door: { name: "Door", locked: true },
        windows: { name: "Windows" },
        "window-1": { name: "Window 1" },
        "window-2": { name: "Window 2", locked: true },
      }),
      layerIds: ["window-2", "door"],
    });

    expect(plan.layerIds).toEqual(["door", "window-2"]);

    const leaves = rasterLeaves(plan.roots);
    const door = leaves.find((leaf) => leaf.sourceLayerId === "door")!;
    const window = leaves.find((leaf) => leaf.sourceLayerId === "window-2")!;

    expect(door.locked).toBe(true);
    expect(window.locked).toBe(true);
    expect(door.visible).toBe(true);
  });

  it("maps fractional units deterministically to integer pixels", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="chip" id="chip"><rect id="chip-rect" x="0.5" y="0.5" width="10.5" height="20.25"/></g>
    </svg>`;

    const input = {
      snapshot: snapshot(artwork, { chip: { name: "Chip" } }),
      layerIds: ["chip"],
    };

    const first = LayeredExportPlanner.plan(input);
    const second = LayeredExportPlanner.plan(input);

    expect(Number.isInteger(first.canvas.width)).toBe(true);
    expect(Number.isInteger(first.canvas.height)).toBe(true);
    expect(second.canvas).toEqual(first.canvas);
    expect(second.roots).toEqual(first.roots);
    expect(second.compositeFragmentSvg).toBe(first.compositeFragmentSvg);
  });

  it("marks element-free layers empty without fragment markup", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="filled" id="filled"><rect id="filled-rect" x="0" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="blank" id="blank"></g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, { filled: { name: "Filled" }, blank: { name: "Blank" } }),
      layerIds: ["filled", "blank"],
    });

    const blank = plan.roots.find((root) => root.sourceLayerId === "blank")!;

    expect(blank.kind).toBe("raster");

    if (blank.kind !== "raster") {
      return;
    }

    expect(blank.empty).toBe(true);
    expect(blank.fragmentSvg).toBe("");
  });

  it("exports the whole document when no layers are selected", () => {
    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(NESTED_ARTWORK, {
        house: { name: "House" },
        door: { name: "Door" },
        windows: { name: "Windows" },
        "window-1": { name: "Window 1" },
        "window-2": { name: "Window 2" },
      }),
      layerIds: [],
    });

    expect(plan.layerIds).toEqual(["house"]);
    expect(plan.roots).toHaveLength(1);
  });

  it("rejects runaway total memory before any pixel work", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="a" id="a"><rect x="0" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="b" id="b"><rect x="20" y="0" width="10" height="10"/></g>
      <g data-nosvg-id="c" id="c"><rect x="40" y="0" width="10" height="10"/></g>
    </svg>`;

    expect(() =>
      LayeredExportPlanner.plan({
        snapshot: snapshot(artwork, { a: { name: "A" }, b: { name: "B" }, c: { name: "C" } }),
        layerIds: ["a", "b", "c"],
        width: 4000,
        height: 4000,
      })
    ).toThrowError(RasterExportValidationError);

    expect(RASTER_EXPORT_LIMITS.maxMemoryBytes).toBe(256 * 1024 * 1024);
  });

  it("flattens a sensitive node whose single child expands into several leaves", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="panel" id="panel" opacity="0.5">
        <g data-nosvg-id="windows" id="windows">
          <g data-nosvg-id="w1" id="w1"><rect id="glass-1" x="0" y="0" width="10" height="10"/></g>
          <g data-nosvg-id="w2" id="w2"><rect id="glass-2" x="20" y="0" width="10" height="10"/></g>
        </g>
      </g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, {
        panel: { name: "Panel" },
        windows: { name: "Windows" },
        w1: { name: "W1" },
        w2: { name: "W2" },
      }),
      layerIds: ["panel"],
    });

    expect(plan.roots).toHaveLength(1);

    const panel = plan.roots[0]!;

    expect(panel.kind).toBe("raster");
    expect(plan.warnings.some((warning) => warning.layerId === "panel" && warning.code === "flatten.compositing")).toBe(true);
  });

  it("keeps a sensitive node separable when it contributes a single leaf", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <g data-nosvg-id="panel" id="panel" opacity="0.5">
        <g data-nosvg-id="badge" id="badge"><rect id="badge-rect" x="0" y="0" width="10" height="10"/></g>
      </g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, { panel: { name: "Panel" }, badge: { name: "Badge" } }),
      layerIds: ["panel"],
    });

    expect(plan.roots).toHaveLength(1);

    const panel = plan.roots[0]!;

    expect(panel.kind).toBe("group");
    expect(plan.warnings.some((warning) => warning.code === "flatten.compositing")).toBe(false);
  });

  it("flattens only the subset under the nearest shared sensitive ancestor", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <g data-nosvg-id="stage" id="stage">
        <g data-nosvg-id="cast" id="cast" opacity="0.5">
          <g data-nosvg-id="r1" id="r1"><rect id="rect-1" x="0" y="0" width="10" height="10"/></g>
          <g data-nosvg-id="r2" id="r2"><rect id="rect-2" x="20" y="0" width="10" height="10"/></g>
        </g>
        <g data-nosvg-id="r3" id="r3"><rect id="rect-3" x="100" y="0" width="10" height="10"/></g>
      </g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, {
        stage: { name: "Stage" },
        cast: { name: "Cast" },
        r1: { name: "R1" },
        r2: { name: "R2" },
        r3: { name: "R3" },
      }),
      layerIds: ["r1", "r2", "r3"],
    });

    expect(plan.roots).toHaveLength(2);

    const [cast, r3] = plan.roots;

    expect(cast?.kind).toBe("raster");
    expect(r3?.kind).toBe("raster");

    if (cast?.kind !== "raster" || r3?.kind !== "raster") {
      return;
    }

    expect(cast.sourceLayerId).toBe("cast");
    expect(cast.fragmentSvg).toContain("rect-1");
    expect(cast.fragmentSvg).toContain("rect-2");
    expect(cast.fragmentSvg).not.toContain("rect-3");
    expect(r3.fragmentSvg).toContain("rect-3");
    expect(plan.warnings.some((warning) => warning.layerId === "cast")).toBe(true);
  });

  it("prefers the innermost shared sensitive ancestor over an outer one", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <g data-nosvg-id="outer" id="outer" opacity="0.5">
        <g data-nosvg-id="inner" id="inner" filter="url(#soft)">
          <g data-nosvg-id="r1" id="r1"><rect id="rect-1" x="0" y="0" width="10" height="10"/></g>
          <g data-nosvg-id="r2" id="r2"><rect id="rect-2" x="20" y="0" width="10" height="10"/></g>
        </g>
        <g data-nosvg-id="r3" id="r3"><rect id="rect-3" x="100" y="0" width="10" height="10"/></g>
      </g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, {
        outer: { name: "Outer" },
        inner: { name: "Inner" },
        r1: { name: "R1" },
        r2: { name: "R2" },
        r3: { name: "R3" },
      }),
      layerIds: ["r1", "r2", "r3"],
    });

    const warningLayers = plan.warnings.filter((warning) => warning.code === "flatten.compositing").map((warning) => warning.layerId);

    expect(warningLayers).toContain("inner");
    expect(plan.roots).toHaveLength(1);
    expect(plan.roots[0]?.kind).toBe("raster");
  });

  it("preserves hidden and locked metadata on subset-flattened layers", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100">
      <g data-nosvg-id="cast" id="cast" opacity="0.5">
        <g data-nosvg-id="r1" id="r1"><rect id="rect-1" x="0" y="0" width="10" height="10"/></g>
        <g data-nosvg-id="r2" id="r2" display="none"><rect id="rect-2" x="20" y="0" width="10" height="10"/></g>
      </g>
      <g data-nosvg-id="r3" id="r3"><rect id="rect-3" x="100" y="0" width="10" height="10"/></g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, {
        cast: { name: "Cast" },
        r1: { name: "R1" },
        r2: { name: "R2", locked: true },
        r3: { name: "R3" },
      }),
      layerIds: ["r1", "r2", "r3"],
    });

    expect(plan.roots).toHaveLength(2);

    const cast = plan.roots[0]!;

    expect(cast.kind).toBe("raster");

    if (cast.kind !== "raster") {
      return;
    }

    expect(cast.visible).toBe(false);
    expect(cast.locked).toBe(true);
    expect(cast.fragmentSvg).toContain("rect-1");
    expect(cast.fragmentSvg).toContain("rect-2");
    expect(plan.warnings.some((warning) => warning.code === "flatten.mixed-visibility" && warning.layerId === "cast")).toBe(true);
  });

  it("documents the preserveAspectRatio contract on non-uniform canvases", () => {
    const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" preserveAspectRatio="xMidYMid meet">
      <g data-nosvg-id="banner" id="banner"><rect id="banner-rect" x="0" y="0" width="100" height="50"/></g>
    </svg>`;

    const plan = LayeredExportPlanner.plan({
      snapshot: snapshot(artwork, { banner: { name: "Banner" } }),
      layerIds: ["banner"],
      width: 200,
      height: 200,
      aspectLocked: false,
    });

    expect(plan.canvas.width).toBe(200);
    expect(plan.canvas.height).toBe(200);
    expect(plan.canvas.scaleX).not.toBe(plan.canvas.scaleY);

    const banner = plan.roots[0]!;

    expect(banner.kind).toBe("raster");

    if (banner.kind !== "raster") {
      return;
    }

    expect(banner.fragmentSvg).toContain('preserveAspectRatio="xMidYMid meet"');
  });
});
