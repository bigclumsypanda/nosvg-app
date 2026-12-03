import { describe, expect, it } from "vitest";

import type { AgentFocusSignal } from "@/Application/Agents/Focus/Interfaces/AgentFocusSignal";
import type { AgentFollowMode } from "@/Application/Preferences/Types/AgentFollowMode";
import { AgentCanvasCueBus } from "@/Views/Models/Editor/AgentFollow/Models/AgentCanvasCueBus";
import { AgentFollowDirector } from "@/Views/Models/Editor/AgentFollow/Models/AgentFollowDirector";
import type { AgentCanvasCue } from "@/Views/Models/Editor/AgentFollow/Types/AgentCanvasCue";

function harness(options: { readonly mode?: AgentFollowMode; readonly activeChatId?: string | null; readonly mcpMode?: boolean } = {})
{
  const bus = new AgentCanvasCueBus();
  const cues: AgentCanvasCue[] = [];
  const followed: string[] = [];
  let now = 1_000;

  bus.subscribe((cue) => cues.push(cue));

  const director = new AgentFollowDirector(bus, {
    mode: () => options.mode ?? "animated",
    activeChatId: () => options.activeChatId ?? "chat-1",
    mcpModeActive: () => options.mcpMode ?? false,
    onFrameFollowed: (frameId) => followed.push(frameId),
    now: () => now,
  });

  return {
    director,
    cues,
    followed,
    advance: (ms: number): void => {
      now += ms;
    },
    cameras: () => cues.flatMap((cue) => cue.kind === "camera" ? [cue] : []),
  };
}

function signal(toolCallId: string, layerIds: readonly string[], phase: AgentFocusSignal["phase"] = "commit"): AgentFocusSignal
{
  return { toolCallId, toolName: "set_layer_parameter", phase, frameId: "frame-a", layerIds, revealsArtwork: true };
}

const CHAT = { kind: "chat", chatId: "chat-1" } as const;

describe("AgentFollowDirector", () => {
  it("follows only the conversation on screen, MCP taking over in MCP mode", () => {
    const chat = harness({ activeChatId: "chat-2" });
    chat.director.follow(signal("a", ["sun"]), CHAT);
    chat.director.follow(signal("b", ["sun"]), { kind: "mcp" });

    expect(chat.cues).toEqual([]);

    const mcp = harness({ mcpMode: true });
    mcp.director.follow(signal("a", ["sun"]), CHAT);
    mcp.director.follow(signal("b", ["sun"]), { kind: "mcp" });

    expect(mcp.cameras()).toHaveLength(1);
    expect(mcp.followed).toEqual(["frame-a"]);
  });

  it.each(
    [
      ["off", 0, 0],
      ["instant", 1, 0],
      ["animated", 1, 1],
    ] as const,
  )("in %s mode sends %i camera and %i reveal cues for a commit", (mode, cameras, reveals) => {
    const { director, cues } = harness({ mode });
    director.follow(signal("a", ["sun"]), CHAT);

    expect(cues.filter((cue) => cue.kind === "camera")).toHaveLength(cameras);
    expect(cues.filter((cue) => cue.kind === "reveal")).toHaveLength(reveals);
  });

  it("frames up to three simultaneous calls together and steps back to the frame for more, until the burst calms down", () => {
    const { director, cameras, advance } = harness();

    for (const [index, layerId] of ["sun", "suit", "cloud"].entries()) {
      director.follow(signal(`call-${index}`, [layerId], "intent"), CHAT);
      director.follow(signal(`call-${index}`, [layerId]), CHAT);
    }

    expect(cameras().at(-1)?.targets).toEqual([{ frameId: "frame-a", layerIds: ["sun", "suit", "cloud"] }]);

    director.follow(signal("call-3", ["star"]), CHAT);

    expect(cameras().at(-1)?.targets).toEqual([{ frameId: "frame-a", layerIds: [] }]);

    advance(400);
    director.follow(signal("call-4", ["eye"]), CHAT);

    expect(cameras().at(-1)?.targets).toEqual([{ frameId: "frame-a", layerIds: [] }]);

    advance(5_000);
    director.follow(signal("call-5", ["eye"]), CHAT);

    expect(cameras().at(-1)?.targets).toEqual([{ frameId: "frame-a", layerIds: ["eye"] }]);
  });
});
