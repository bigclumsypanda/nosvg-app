import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

export const FIXTURE_ARTWORK = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g data-nosvg-id="base" id="base">
    <g data-nosvg-id="wall" id="wall">
      <rect data-nosvg-id="wall-body" id="wall-body" width="100" height="100" fill="#e8dcc8"/>
      <g data-nosvg-id="door" id="door">
        <rect data-nosvg-id="door-panel" id="door-panel" x="40" y="40" width="20" height="60" fill="#6b4a2b"/>
      </g>
      <g data-nosvg-id="windows" id="windows">
        <rect data-nosvg-id="window-glass" id="window-glass" x="10" y="10" width="10" height="10" fill="#a8d8ea"/>
      </g>
    </g>
  </g>
</svg>
`;

export function fixtureManifest(): NoSvgManifest
{
  return {
    format: { id: "nosvg/document", version: 1 },
    document: {
      uuid: "123e4567-e89b-12d3-a456-426614174000",
      name: "House",
      createdAt: "2026-09-04T00:00:00Z",
      updatedAt: "2026-09-04T00:00:00Z",
    },
    canvas: {
      viewBox: { minX: 0, minY: 0, width: 100, height: 100 },
      width: 100,
      height: 100,
      preserveAspectRatio: "xMidYMid meet",
      units: "px",
    },
    layers: {
      base: { name: "House", tags: ["root"] },
      wall: { name: "Wall", tags: ["structure"] },
      "wall-body": { name: "Wall body" },
      door: {
        name: "Door",
        params: [
          {
            id: "door-color",
            name: "color",
            kind: "color",
            default: "#6b4a2b",
            bindings: [{ kind: "attribute", element: "door-panel", attribute: "fill" }],
          },
          {
            id: "door-opacity",
            name: "opacity",
            kind: "opacity",
            default: 1,
            constraints: { min: 0, max: 1, step: 0.05 },
            bindings: [{ kind: "attribute", element: "door-panel", attribute: "opacity" }],
          },
        ],
      },
      "door-panel": { name: "Door panel" },
      windows: { name: "Windows" },
      "window-glass": { name: "Glass" },
    },
  };
}

export interface FixtureDocumentState
{
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
}

export function fixtureDocumentState(): FixtureDocumentState
{
  return {
    manifest: fixtureManifest(),
    artwork: FIXTURE_ARTWORK,
    preview: null,
    references: {},
  };
}

export function makeEngine(options?: ConstructorParameters<typeof TransactionEngine>[1]): TransactionEngine
{
  return new TransactionEngine(fixtureDocumentState(), options);
}
