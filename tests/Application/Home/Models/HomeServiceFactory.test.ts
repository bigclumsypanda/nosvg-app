import { describe, expect, it, vi } from "vitest";

import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("Home service", () => {
  it("registers an indexed file before revealing it", async () => {
    const bridge = new MockNativeBridge({ files: { "/documents/icon.nosvg": "document" } });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "icon",
      filePath: "/documents/icon.nosvg",
      fileName: "icon.nosvg",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordOpen("icon", "2026-09-05T12:00:00.000Z");

    const service = HomeServiceFactory.create(bridge, persistence);
    const document = (await service.index.refresh()).recents[0];

    if (document === undefined) {
      throw new Error("expected a recent document");
    }

    await service.revealDocument(document);

    expect(bridge.calls).toContain("registerKnownDocument");
    expect(bridge.calls).toContain("revealInFolder");
    service.dispose();
  });

  it("files each recovered project once, even when adoption is asked for twice at the same time", async () => {
    const bridge = new MockNativeBridge({});
    await bridge.writeProjectRecovery({ project: ProjectFileFactory.create({ name: "Crashed" }), revision: 2, persistedRevision: 0, canonicalPath: null });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);

    const counts = await Promise.all([service.adoptRecoveredProjects(), service.adoptRecoveredProjects()]);

    expect(counts).toEqual([1, 1]);
    expect(Object.keys(bridge.projectFiles)).toEqual(["/mock/Documents/NoSVG/Crashed.nosvg"]);
    service.dispose();
    await persistence.close();
  });

  it("finishes an adoption a crash cut short without filing its projects again", async () => {
    const bridge = new MockNativeBridge({ files: { "/home/site.nosvg": "project-container" } });
    const saved = ProjectFileFactory.create({ name: "Site" });
    bridge.projectFiles["/home/site.nosvg"] = saved;
    await bridge.writeProjectRecovery({ project: ProjectFileFactory.create({ name: "Draft" }), revision: 2, persistedRevision: 0, canonicalPath: null });
    await bridge.writeProjectRecovery({ project: { ...saved, name: "Site edits" }, revision: 3, persistedRevision: 1, canonicalPath: "/home/site.nosvg" });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);
    const deleteSnapshot = bridge.deleteProjectRecovery.bind(bridge);

    bridge.deleteProjectRecovery = () => Promise.reject(new Error("quit midway"));
    await service.adoptRecoveredProjects();
    bridge.deleteProjectRecovery = deleteSnapshot;
    await service.adoptRecoveredProjects();

    expect(Object.keys(bridge.projectFiles).sort()).toEqual(["/home/site.nosvg", "/mock/Documents/NoSVG/Draft.nosvg", "/mock/Documents/NoSVG/Site edits.nosvg"]);
    expect((await bridge.listProjectRecovery()).records).toHaveLength(0);
    service.dispose();
    await persistence.close();
  });

  it("lists a new project in the recents as soon as the library holds it", async () => {
    const bridge = new MockNativeBridge({});
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeServiceFactory.create(bridge, persistence);

    await service.createProjectFile("Poster");
    await service.projectFiles.flushAutosave();

    await vi.waitFor(async () => expect((await service.index.refresh()).recents.map((document) => document.filePath)).toEqual(["/mock/Documents/NoSVG/Poster.nosvg"]));
    service.dispose();
    await persistence.close();
  });

  it("creates an unsaved project with a default Pack/Frame and opens saved files by path", async () => {
    const bridge = new MockNativeBridge({});
    bridge.nextProjectPick = { path: "/projects/site.nosvg" };
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    const service = HomeServiceFactory.create(bridge, persistence);
    const created = await service.createProjectFile("Site");

    expect(created.path).toBeNull();
    expect(created.project.name).toBe("Site");
    expect(created.project.packs).toHaveLength(1);
    expect(created.project.frames).toHaveLength(1);

    await service.projectFiles.saveProjectAs({});
    const reopened = await service.openProjectFile("/projects/site.nosvg");

    expect(reopened.project.id).toBe(created.project.id);
    service.dispose();
  });
});
