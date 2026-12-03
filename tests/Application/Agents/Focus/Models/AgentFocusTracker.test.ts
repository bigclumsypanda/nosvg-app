import { describe, expect, it } from "vitest";

import { AgentFocusTracker } from "@/Application/Agents/Focus/Models/AgentFocusTracker";
import type { NoSvgAgentEvent } from "@/Application/Agents/Types/NoSvgAgentEvent";

const BASE = { agentId: "agent", mode: "svg-editor", contextKey: "ctx", turnId: "turn" } as const;

function requested(toolName: string, input: string, toolCallId = "call-1"): NoSvgAgentEvent
{
  return { ...BASE, type: "tool-requested", stepNumber: 1, toolName, toolCallId, input };
}

function result(toolName: string, output: string, category: "read" | "mutation" | "error" = "mutation", toolCallId = "call-1"): NoSvgAgentEvent
{
  return { ...BASE, type: "tool-result", stepNumber: 1, toolName, toolCallId, category, durationMs: 1, output };
}

describe("AgentFocusTracker", () => {
  it("reports a layer edit's intent on its default frame and its commit on the frame the result names", () => {
    const tracker = new AgentFocusTracker(() => "frame-default");

    expect(tracker.track(requested("replace_layer", '{"layerId":"sun","svg":"<g/>"}'))).toMatchObject({ phase: "intent", frameId: "frame-default", layerIds: ["sun"], revealsArtwork: true });
    expect(tracker.track(result("replace_layer", '{"frameId":"frame-b","affectedIds":["sun","sun-rays"]}'))).toMatchObject({ phase: "commit", frameId: "frame-b", layerIds: ["sun", "sun-rays"] });
  });

  it("shows a read once it ran, without the whole-document pseudo layer", () => {
    const tracker = new AgentFocusTracker(() => null);

    expect(tracker.track(requested("render_layer", '{"frameId":"frame-a","layerId":"document"}'))).toBeNull();
    expect(tracker.track(result("render_layer", "{}", "read"))).toMatchObject({ phase: "read", frameId: "frame-a", layerIds: [], revealsArtwork: false });
  });

  it("keeps the camera still before a new layer exists unless it names its parent group", () => {
    const tracker = new AgentFocusTracker(() => "frame-a");

    expect(tracker.track(requested("create_layer", '{"layerId":"star","svg":"<path/>"}'))).toBeNull();
    expect(tracker.track(requested("create_layer", '{"layerId":"eye","parentId":"head"}', "call-2"))).toMatchObject({ layerIds: ["head"], revealsArtwork: false });
  });

  it("reads ids from a payload that was cut mid-JSON", () => {
    const tracker = new AgentFocusTracker(() => null);
    const cut = '{"frameId":"frame-a","layerId":"cloud","svg":"<g><path d=\\"M0 0 L10';

    expect(tracker.track(requested("replace_layer", cut))).toMatchObject({ frameId: "frame-a", layerIds: ["cloud"] });
  });

  it("ignores failed calls and tools the canvas cannot show", () => {
    const tracker = new AgentFocusTracker(() => "frame-a");

    tracker.track(requested("delete_layer", '{"layerId":"sun"}'));

    expect(tracker.track(result("delete_layer", "", "error"))).toBeNull();
    expect(tracker.track(requested("mcp_remote_search", '{"frameId":"frame-a"}', "call-2"))).toBeNull();
    expect(tracker.track(requested("load_skill", '{"name":"x"}', "call-3"))).toBeNull();
  });
});
