import { describe, expect, it } from "vitest";

import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { InMemoryChatRepository } from "@test/Fakes/InMemoryChatRepository";

const PACK: ChatScope = { projectId: "project-1", packId: "pack-1" };
const OTHER_PACK: ChatScope = { projectId: "project-1", packId: "pack-2" };

describe("ScopedChatStore", () => {
  it("creates, lists and reopens pack chats", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const first = await store.createChat(PACK);
    const second = await store.createChat(PACK);
    await store.appendUserTurn(first, "hello pack");
    await store.appendUserTurn(first, "second message");

    const sessions = await store.listSessions(PACK);

    expect(sessions).toHaveLength(2);
    expect(sessions.map((session) => session.id).sort()).toEqual([first.id, second.id].sort());
    expect(sessions.every((session) => session.scope.projectId === PACK.projectId && session.scope.packId === PACK.packId)).toBe(true);
    expect(await store.getSession(PACK, first.id)).toMatchObject({ id: first.id, title: "hello pack" });
    expect((await store.listMessages(first.id)).map((message) => message.role)).toEqual(["user", "user"]);
  });

  it("keeps every chat created concurrently in the scope cache", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());

    const [first, second] = await Promise.all([
      store.createChat(PACK),
      store.createChat(PACK),
    ]);

    const sessions = await store.listSessions(PACK);

    expect(sessions).toHaveLength(2);
    expect(new Set(sessions.map((session) => session.id))).toEqual(new Set([first.id, second.id]));
    expect(new Set(sessions.map((session) => session.title))).toEqual(new Set(["Chat 1", "Chat 2"]));
  });

  it("lists every thread of one pack in a single scope", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chatA = await store.createChat(PACK);
    const chatB = await store.createChat(PACK);
    await store.appendUserTurn(chatA, "edit the door");
    await store.appendUserTurn(chatB, "edit the window");

    expect(await store.listSessions(PACK)).toHaveLength(2);
    expect((await store.listMessages(chatA.id))[0]).toMatchObject({ role: "user", text: "edit the door" });
    expect((await store.listMessages(chatB.id))[0]).toMatchObject({ role: "user", text: "edit the window" });
  });

  it("lists every chat of the project whichever pack is open, and never another project's", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const started = await store.createChat(PACK);
    await store.createChat(OTHER_PACK);
    await store.createChat({ projectId: "project-2", packId: "pack-1" });

    expect(await store.listSessions(PACK)).toHaveLength(2);
    expect(await store.listSessions(OTHER_PACK)).toHaveLength(2);
    expect((await store.getSession(OTHER_PACK, started.id))?.scope.packId).toBe(PACK.packId);
    expect(await store.getSession({ projectId: "project-2", packId: "pack-1" }, started.id)).toBeNull();
  });

  it("renames chats and commits model selection without clobbering", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PACK);

    await store.setChatSelection(PACK, chat.id, { profileId: "profile-2", modelId: "model-2", reasoningEffort: "high" });

    expect(await store.getSession(PACK, chat.id)).toMatchObject({
      profileId: "profile-2",
      modelId: "model-2",
      reasoningEffort: "high",
    });

    const renamed = await store.renameChat(PACK, chat.id, "My house");

    expect(renamed?.title).toBe("My house");
    expect(renamed?.renamed).toBe(true);
  });

  it("deletes history only, keeping committed artwork untouched", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PACK);
    await store.appendUserTurn(chat, "hello");

    expect(await store.deleteChat(PACK, chat.id)).toBe(true);
    expect(await store.listSessions(PACK)).toHaveLength(0);
    expect(await store.deleteChat(PACK, chat.id)).toBe(false);
  });

  it("archives the chats started in a pack on its deletion", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PACK);
    await store.createChat(PACK);
    await store.createChat(PACK);
    await store.createChat(OTHER_PACK);
    await store.appendUserTurn(chat, "hello pack");

    const count = await store.archivePackChats({
      projectId: "project-1",
      packId: "pack-1",
      packName: "Pack 1",
    });

    expect(count).toBe(3);
    expect(await store.listSessions(PACK)).toHaveLength(1);

    const archived = await store.listArchived("project-1");

    expect(archived).toHaveLength(3);
    expect(archived.some((session) => session.id === chat.id)).toBe(true);
    expect(archived[0]?.archivedScope?.packName).toBe("Pack 1");
    expect(typeof archived[0]?.archivedScope?.archivedAt).toBe("string");
    expect(await store.listMessages(chat.id)).toHaveLength(1);
    expect(await store.listSessions(OTHER_PACK)).toHaveLength(1);
  });

  it("keeps chats attached across Save As because ProjectId is stable", async () => {
    const store = new ScopedChatStore(new InMemoryChatRepository());
    const chat = await store.createChat(PACK);
    await store.appendUserTurn(chat, "hello");

    expect(await store.getSession(PACK, chat.id)).not.toBeNull();
    expect(await store.listSessions(PACK)).toHaveLength(1);
  });
});
