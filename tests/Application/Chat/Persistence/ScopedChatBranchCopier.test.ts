import { describe, expect, it, vi } from "vitest";

import type { ChatAssistantMessage } from "@/Application/Chat/Interfaces/ChatAssistantMessage";
import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { InMemoryChatRepository } from "@test/Fakes/InMemoryChatRepository";

const SOURCE: ChatScope = { projectId: "project-1", packId: "pack-1" };
const BRANCH: ChatScope = { projectId: "project-2", packId: "pack-1" };

function assistantMessage(sessionId: string, text: string): ChatAssistantMessage
{
  const timestamp = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    role: "assistant",
    text,
    reasoning: "",
    blocks: [],
    status: "complete",
    truncated: false,
    runId: "run-1",
    documentId: SOURCE.packId,
    chatId: sessionId,
    profileId: "profile-1",
    modelId: "model-1",
    tools: [],
    error: null,
    committedOperationIds: [],
    usage: null,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

describe("ScopedChatStore.copyProjectChats", () => {
  it("copies sessions and messages into the branch scope with new chat ids", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const first = await store.createChat(SOURCE, { profileId: "profile-1", modelId: "model-1" });
    await store.setChatReasoningEffort(SOURCE, first.id, "medium");
    await store.setReferencesPinned(SOURCE, first.id, true);
    await store.appendUserTurn(first, "draw a castle");
    await store.appendAssistantMessage(first, assistantMessage(first.id, "here it is"));

    const copied = await store.copyProjectChats({ fromProjectId: SOURCE.projectId, toProjectId: BRANCH.projectId, packIds: [SOURCE.packId] });

    expect(copied).toBe(1);

    const branchSessions = await store.listSessions(BRANCH);

    expect(branchSessions).toHaveLength(1);

    const branchSession = branchSessions[0];

    if (branchSession === undefined) {
      throw new Error("expected one branch session");
    }

    expect(branchSession.id).not.toBe(first.id);
    expect(branchSession.title).toBe("draw a castle");
    expect(branchSession.profileId).toBe("profile-1");
    expect(branchSession.modelId).toBe("model-1");
    expect(branchSession.reasoningEffort).toBe("medium");
    expect(branchSession.referencesPinned).toBe(true);

    const branchMessages = await store.listMessages(branchSession.id);

    expect(branchMessages.map((message) => message.role)).toEqual(["user", "assistant"]);
    expect(branchMessages[0]).toMatchObject({ role: "user", text: "draw a castle" });
    expect(branchMessages[1]).toMatchObject({ role: "assistant", text: "here it is", chatId: branchSession.id });

    const sourceMessages = await store.listMessages(first.id);

    expect(sourceMessages).toHaveLength(2);

    await store.appendUserTurn(branchSession, "make it night");

    expect(await store.listMessages(branchSession.id)).toHaveLength(3);
    expect(await store.listMessages(first.id)).toHaveLength(2);
  });

  it("skips archived threads and copies nothing twice for the same project", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const live = await store.createChat(SOURCE);
    await store.appendUserTurn(live, "live thread");
    const archived = await store.createChat(SOURCE);
    await store.appendUserTurn(archived, "old thread");
    await store.archiveChat(SOURCE, archived.id, "Pack");

    const copied = await store.copyProjectChats({ fromProjectId: SOURCE.projectId, toProjectId: BRANCH.projectId, packIds: [SOURCE.packId] });

    expect(copied).toBe(1);
    expect(await store.listSessions(BRANCH)).toHaveLength(1);
    expect(await store.copyProjectChats({ fromProjectId: SOURCE.projectId, toProjectId: SOURCE.projectId, packIds: [SOURCE.packId] })).toBe(0);
  });

  it("waits for an in-flight branch copy before listing the new scope", async () => {
    const repository = new InMemoryChatRepository();
    const store = new ScopedChatStore(repository);
    const original = await store.createChat(SOURCE);
    await store.appendUserTurn(original, "project thread");

    let release: () => void = () => undefined;

    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const commit = repository.createSession.bind(repository);

    vi.spyOn(repository, "createSession").mockImplementation(async (input) => {
      await gate;
      await commit(input);
    });

    const copy = store.copyProjectChats({ fromProjectId: SOURCE.projectId, toProjectId: BRANCH.projectId, packIds: [SOURCE.packId] });
    const listing = store.listSessions(BRANCH);

    release();

    expect(await copy).toBe(1);
    expect((await listing).map((session) => session.title)).toEqual(["project thread"]);
  });
});
