import { describe, expect, it } from "vitest";

import { HomeDocumentIndexer } from "@/Application/Home/Models/HomeDocumentIndexer";
import { HomeIndexServiceFactory } from "@/Application/Home/Models/HomeIndexServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectFileIndexPayload } from "@/Application/Projects/ProjectFiles/Models/ProjectFileIndexPayload";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { ProjectIdFactory } from "@/Domain/Project/Models/ProjectIdFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("HomeDocumentIndexer Save As branch", () => {
  it("keeps the original recent row and adds the branch as a second row", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();
    const indexer = new HomeDocumentIndexer(persistence);
    const original = ProjectFileFactory.create({ name: "Castle" });
    const frameId = original.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    await indexer.indexSaved(ProjectFileIndexPayload.rowId(original), "/docs/castle.nosvg", ProjectFileIndexPayload.savedManifest(original, frameId));

    const branch: ProjectFile = { ...original, id: ProjectIdFactory.create(), name: "Castle night" };
    await indexer.indexSaved(ProjectFileIndexPayload.rowId(branch), "/docs/castle night.nosvg", ProjectFileIndexPayload.savedManifest(branch, frameId));

    const home = HomeIndexServiceFactory.create(persistence);
    const snapshot = await home.refresh();
    const byId = new Map(snapshot.recents.map((document) => [document.id, document]));

    expect(byId.size).toBe(2);
    expect(byId.get(original.id as string)?.filePath).toBe("/docs/castle.nosvg");
    expect(byId.get(branch.id as string)?.filePath).toBe("/docs/castle night.nosvg");
    home.dispose();
  });
});
