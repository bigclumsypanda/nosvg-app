import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("ScopedChatRepository", () => {
  it("stores pack scope and lists one pack at a time", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();

    await persistence.chat.createSession({
      id: "pack-chat",
      title: JSON.stringify({ title: "Pack chat" }),
      createdAt: "2026-09-16T00:00:00Z",
      updatedAt: "2026-09-16T00:00:00Z",
      projectId: "project-1",
      packId: "pack-1",
      frameId: null,
    });

    await persistence.chat.createSession({
      id: "second-chat",
      title: JSON.stringify({ title: "Second chat" }),
      createdAt: "2026-09-16T00:00:01Z",
      updatedAt: "2026-09-16T00:00:01Z",
      projectId: "project-1",
      packId: "pack-1",
      frameId: null,
    });

    await persistence.chat.createSession({
      id: "other-pack-chat",
      title: JSON.stringify({ title: "Other" }),
      createdAt: "2026-09-16T00:00:02Z",
      updatedAt: "2026-09-16T00:00:02Z",
      projectId: "project-1",
      packId: "pack-2",
      frameId: null,
    });

    const packChats = await persistence.chat.listScopedSessions("project-1", "pack-1");

    expect(packChats.map((row) => row.id).sort()).toEqual(["pack-chat", "second-chat"]);

    await persistence.chat.setArchivedScope("second-chat", JSON.stringify({ packName: "Pack 1", frameName: null, archivedAt: "2026-09-16T00:00:03Z" }), "2026-09-16T00:00:03Z");

    expect(await persistence.chat.listScopedSessions("project-1", "pack-1")).toHaveLength(1);
    expect(await persistence.chat.listScopedSessions("project-1", "pack-1", true)).toHaveLength(2);

    const fetched = await persistence.chat.getSession("pack-chat");

    expect(fetched).toMatchObject({ projectId: "project-1", packId: "pack-1", frameId: null, archivedScope: null });

    await persistence.close();
  });
});
