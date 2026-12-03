import { describe, expect, it } from "vitest";

import type { AgentRunScope } from "@/Application/Agents/Interfaces/AgentRunScope";
import { FrameTargetResolver } from "@/Application/Agents/Models/FrameTargetResolver";

const PACK_CHAT: AgentRunScope = {
  projectId: "project-1",
  packId: "pack-1",
  chatId: "chat-1",
  mentionedFrameIds: [],
  projectRevision: 1,
};

const MEMBERS = new Set(["frame-a", "frame-b"]);

describe("FrameTargetResolver", () => {
  it("uses one valid pack-chat mention as the default target", () => {
    const scope: AgentRunScope = { ...PACK_CHAT, mentionedFrameIds: ["frame-b"] };

    expect(FrameTargetResolver.resolve({ scope, packFrameIds: MEMBERS })).toEqual({
      ok: true,
      frameId: "frame-b",
    });
  });

  it("rejects pack-chat mutations without a target", () => {
    const result = FrameTargetResolver.resolve({ scope: PACK_CHAT, packFrameIds: MEMBERS });

    expect(result.ok).toBe(false);
  });

  it("requires one explicit target per call with multiple mentions", () => {
    const scope: AgentRunScope = { ...PACK_CHAT, mentionedFrameIds: ["frame-a", "frame-b"] };
    const result = FrameTargetResolver.resolve({ scope, packFrameIds: MEMBERS });

    expect(result.ok).toBe(false);

    const explicit = FrameTargetResolver.resolve({ scope, explicitFrameId: "frame-a", packFrameIds: MEMBERS });

    expect(explicit).toEqual({ ok: true, frameId: "frame-a" });
  });

  it("rejects forged cross-pack frame ids fail-closed", () => {
    const result = FrameTargetResolver.resolve({ scope: PACK_CHAT, explicitFrameId: "frame-x", packFrameIds: MEMBERS });

    expect(result).toEqual({ ok: false, error: "frame 'frame-x' is not part of the active pack; valid frame ids: frame-a, frame-b" });
  });

  it("lists the valid frame ids when the target is ambiguous", () => {
    const result = FrameTargetResolver.resolve({ scope: PACK_CHAT, packFrameIds: MEMBERS });

    expect(result).toEqual({ ok: false, error: "frameId is required: pass one of frame-a, frame-b" });
  });

  it("uses the only frame of the pack when nothing is mentioned", () => {
    const result = FrameTargetResolver.resolve({ scope: PACK_CHAT, packFrameIds: new Set(["frame-a"]) });

    expect(result).toEqual({ ok: true, frameId: "frame-a" });
    expect(FrameTargetResolver.defaultFrameId(PACK_CHAT, new Set(["frame-a"]))).toBe("frame-a");
    expect(FrameTargetResolver.defaultFrameId(PACK_CHAT, MEMBERS)).toBeNull();
  });
});
