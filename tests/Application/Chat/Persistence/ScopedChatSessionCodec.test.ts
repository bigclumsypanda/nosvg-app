import { describe, expect, it } from "vitest";

import { ScopedChatSessionCodec } from "@/Application/Chat/Persistence/ScopedChatSessionCodec";
import type { ChatSessionRecord } from "@/Application/Persistence/Interfaces/ChatSessionRecord";

function record(overrides: Partial<ChatSessionRecord> = {}): ChatSessionRecord
{
  return {
    id: "chat-1",
    title: JSON.stringify({ title: "Pack chat", renamed: false, profileId: null, modelId: null, reasoningEffort: null }),
    createdAt: "2026-09-16T00:00:00Z",
    updatedAt: "2026-09-16T00:00:00Z",
    projectId: "project-1",
    packId: "pack-1",
    frameId: null,
    archivedScope: null,
    ...overrides,
  };
}

describe("ScopedChatSessionCodec", () => {
  it("decodes scoped rows with scope from columns", () => {
    const session = ScopedChatSessionCodec.decode(record());

    expect(session?.scope).toEqual({ projectId: "project-1", packId: "pack-1" });
    expect(session?.archivedScope).toBeNull();
  });

  it("skips pre-pack rows without project/pack columns", () => {
    expect(ScopedChatSessionCodec.decode(record({ projectId: null, packId: null }))).toBeNull();
  });

  it("decodes archived scope envelopes", () => {
    const session = ScopedChatSessionCodec.decode(record({
      archivedScope: JSON.stringify({ packName: "Pack 1", frameName: "Hero", archivedAt: "2026-09-16T00:00:01Z" }),
    }));

    expect(session?.archivedScope).toMatchObject({ packName: "Pack 1", frameName: "Hero" });
  });

  it("round-trips metadata without encoding scope into the title", () => {
    const session = ScopedChatSessionCodec.decode(record())!;

    expect(ScopedChatSessionCodec.encodeMetadata(session)).not.toContain("pack-1");
  });

  it("round-trips the pinned reference capability and treats legacy rows as unpinned", () => {
    expect(ScopedChatSessionCodec.decode(record())?.referencesPinned).toBeNull();

    const pinned = { ...ScopedChatSessionCodec.decode(record())!, referencesPinned: true };
    const restored = ScopedChatSessionCodec.decode(record({ title: ScopedChatSessionCodec.encodeMetadata(pinned) }));

    expect(restored?.referencesPinned).toBe(true);
  });
});
