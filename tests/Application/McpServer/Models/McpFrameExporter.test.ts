import { describe, expect, it } from "vitest";

import { McpFrameExporter } from "@/Application/McpServer/Models/McpFrameExporter";
import type { RendererAccessPort } from "@/Application/Ports/Interfaces/RendererAccessPort";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { makeEngine } from "@test/TransactionFixtures";

describe("McpFrameExporter", () => {
  it("sends a render to a project server whatever its size, while an export result stays capped", async () => {
    const engine = makeEngine();
    const huge = new Uint8Array(9 * 1024 * 1024);
    const renderer: RendererAccessPort = { ...new MockNativeBridge(), renderPng: () => Promise.resolve({ bytes: huge, width: 4096, height: 4096 }) };
    const exporter = new McpFrameExporter(renderer);

    const target = {
      frameId: "frame-1",
      name: "Frame",
      revision: engine.revision,
      artwork: engine.artwork,
      manifest: engine.manifest,
      sortingLayers: [],
      background: { kind: "transparent" as const },
    };

    const picture = await exporter.picture({ target, layerId: null });

    expect(picture.ok && picture.bytes === huge).toBe(true);
    expect(await exporter.export({ target, layerId: null, format: "png" })).toMatchObject({ ok: false });
  });
});
