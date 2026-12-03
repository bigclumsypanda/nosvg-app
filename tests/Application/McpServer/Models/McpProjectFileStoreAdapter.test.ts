import { describe, expect, it } from "vitest";

import { McpProjectFileStoreAdapter } from "@/Application/McpServer/Models/McpProjectFileStoreAdapter";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("McpProjectFileStoreAdapter", () => {
  it("adds to the project open when it was taken, never to one opened meanwhile", async () => {
    let open: ProjectFile = ProjectFileFactory.create({ name: "A" });
    const service = new WorkspaceFileService({ get: () => open, update: (next) => void (open = next) }, new MockNativeBridge());
    const bytes = new TextEncoder().encode("# Brief");

    const store = new McpProjectFileStoreAdapter(service);

    expect((await store.add("brief.md", bytes)).name).toBe("brief.md");

    const stale = new McpProjectFileStoreAdapter(service);

    open = ProjectFileFactory.create({ name: "B" });

    await expect(stale.add("notes.md", bytes)).rejects.toThrow("Another project was opened");
    expect(open.files).toEqual([]);
  });
});
