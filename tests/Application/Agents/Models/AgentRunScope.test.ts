import { describe, expect, it } from "vitest";

import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";

describe("AgentRunScopeModel", () => {
  it("captures an immutable run scope", () => {
    const scope = AgentRunScopeModel.capture({
      projectId: "project-1",
      packId: "pack-1",
      chatId: "chat-1",
      mentionedFrameIds: ["frame-a"],
      projectRevision: 7,
    });

    expect(scope).toMatchObject({ projectId: "project-1", packId: "pack-1", mentionedFrameIds: ["frame-a"], projectRevision: 7 });
  });

  it("rejects blank ids at capture", () => {
    expect(() =>
      AgentRunScopeModel.capture({
        projectId: "project-1",
        packId: "",
        chatId: "chat-1",
        projectRevision: 1,
      })
    ).toThrow();
  });

  it("guards frame membership fail-closed", () => {
    const scope = AgentRunScopeModel.capture({
      projectId: "project-1",
      packId: "pack-1",
      chatId: "chat-1",
      projectRevision: 1,
    });

    const members = new Set(["frame-a"]);

    expect(AgentRunScopeModel.frameInPack(scope, "frame-a", members)).toBe(true);
    expect(AgentRunScopeModel.frameInPack(scope, "frame-x", members)).toBe(false);
    expect(() => AgentRunScopeModel.assertFrameInPack(scope, "frame-x", members)).toThrow();
  });
});
