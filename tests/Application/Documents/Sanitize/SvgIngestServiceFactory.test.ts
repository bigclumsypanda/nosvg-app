// @vitest-environment jsdom

import { describe, expect, it } from "vitest";

import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { SvgSubtreeRejectedError } from "@/Domain/Transactions/Engine/Models/SvgSubtreeRejectedError";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("svg ingestion service", () => {
  it("sanitizes a document and runs the canonical-renderer gate", async () => {
    const bridge = new MockNativeBridge();
    const ingest = SvgIngestServiceFactory.create(bridge);
    const result = await ingest.ingestDocument(`<svg xmlns="http://www.w3.org/2000/svg"><script>x()</script><rect width="1" height="1"/></svg>`);
    expect(result.errors).toEqual([]);
    expect(result.svg).not.toContain("script");
    expect(result.compat).toEqual({ status: "ok" });
    expect(bridge.calls).toContain("compatGate");
  });

  it("rejected documents skip the gate and carry the fatal error", async () => {
    const bridge = new MockNativeBridge();
    const ingest = SvgIngestServiceFactory.create(bridge);
    const result = await ingest.ingestDocument(`<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="dup"/><g data-nosvg-id="dup"/></svg>`);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.compat).toBeNull();
    expect(bridge.calls).not.toContain("compatGate");
  });

  it("sanitizeFragment is the synchronous fragment path the engine injects", () => {
    const bridge = new MockNativeBridge();
    const ingest = SvgIngestServiceFactory.create(bridge);
    const fragment = ingest.sanitizeFragment('<g data-nosvg-id="x"><script>hack()</script><rect width="1" height="1" onclick="x()"/></g>');
    expect(fragment).not.toContain("script");
    expect(fragment).not.toContain("onclick");
    expect(fragment).toContain('data-nosvg-id="x"');
  });

  it("sanitizeDocument is the synchronous document path for system_replace", () => {
    const bridge = new MockNativeBridge();
    const ingest = SvgIngestServiceFactory.create(bridge);
    const svg = ingest.sanitizeDocument(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><script>x()</script><g data-nosvg-id="wall" id="wall"><rect width="10" height="10"/></g></svg>`);
    expect(svg).not.toContain("script");
    expect(svg).toContain('data-nosvg-id="wall"');
    expect(svg.startsWith("<?xml")).toBe(true);
    expect(() => ingest.sanitizeDocument(`<svg xmlns="http://www.w3.org/2000/svg"><g data-nosvg-id="dup"/><g data-nosvg-id="dup"/></svg>`)).toThrow(SvgSubtreeRejectedError);
  });

  it("sanitizeFragment throws the engine's SvgSubtreeRejectedError on fatal input", () => {
    const bridge = new MockNativeBridge();
    const ingest = SvgIngestServiceFactory.create(bridge);
    expect(() => ingest.sanitizeFragment('<g data-nosvg-id="dup"/><g data-nosvg-id="dup"/>')).toThrow(SvgSubtreeRejectedError);
  });
});
