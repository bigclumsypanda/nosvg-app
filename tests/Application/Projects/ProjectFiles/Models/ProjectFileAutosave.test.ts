import { describe, expect, it } from "vitest";

import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

async function settle(ms = 40): Promise<void>
{
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe("ProjectFileServiceFactory autosave", () => {
  it("tells subscribers the save has settled, so the title bar does not stay on Saving", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port, undefined, { idleDebounceMs: 20, maxDirtyLatencyMs: 80 });
    service.createProject("Site");
    await service.saveProjectAs({});

    const statuses: string[] = [];

    service.subscribe((event) => {
      if (event.type === "project-persistence") {
        statuses.push(event.status);
      }
    });

    const coordinator = service.coordinator();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Site v2" }, "Rename", "project.rename");
    await settle(200);

    expect(statuses).toContain("saving");
    expect(statuses.at(-1)).toBe("saved");
  });

  it("autosaves from revision changes and skips writes when nothing changed", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    let writes = 0;
    const original = port.saveProjectFile.bind(port);

    port.saveProjectFile = async (request) => {
      writes += 1;

      return original(request);
    };

    const service = ProjectFileServiceFactory.create(port, undefined, { idleDebounceMs: 20, maxDirtyLatencyMs: 80 });
    service.createProject("Site");
    await service.saveProjectAs({});

    writes = 0;
    const coordinator = service.coordinator();
    const before = service.revision;

    expect(coordinator).not.toBeNull();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Site v2" }, "Rename", "project.rename");
    expect(service.revision).toEqual(before + 1);

    await settle(200);
    expect(writes).toBeGreaterThan(0);
    expect(service.persistedRevision).toEqual(service.revision);
    expect(service.persistenceStatus()).toEqual("saved");

    writes = 0;
    await settle(200);
    expect(writes).toEqual(0);
  });

  it("keeps a new project in the library at once and autosaves it there; without a library it stays unsaved", async () => {
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port, undefined, { idleDebounceMs: 20, maxDirtyLatencyMs: 80 });
    service.createProject("Draft");
    await service.flushAutosave();

    expect(service.canonicalPath()).toBe("/library/Draft.nosvg");
    expect(service.persistenceStatus()).toBe("saved");

    const coordinator = service.coordinator();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Draft v2" }, "Rename", "project.rename");
    await settle(200);

    expect((await port.openProjectFile("/library/Draft.nosvg")).project.name).toBe("Draft v2");

    const offline = new InMemoryProjectFilePort();
    offline.reserveLibraryProjectPath = () => Promise.reject(new Error("no library folder"));
    const unsaved = ProjectFileServiceFactory.create(offline);
    unsaved.createProject("Offline");
    await unsaved.flushAutosave();
    const draft = unsaved.coordinator();
    draft?.commitMetadata({ ...draft.state, name: "Offline v2" }, "Rename", "project.rename");

    expect(unsaved.canonicalPath()).toBeNull();
    expect(unsaved.persistenceStatus()).toBe("unsaved");
  });

  it("manual Save flushes the newest state and Save As branches ProjectId", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/a.nosvg";
    const service = ProjectFileServiceFactory.create(port);
    const project = service.createProject("Site");
    await service.saveProjectAs({});

    const coordinator = service.coordinator();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Site v2" }, "Rename", "project.rename");
    await service.saveProject();

    expect(service.persistedRevision).toEqual(service.revision);

    port.nextPickedPath = "/mem/b.nosvg";
    await service.saveProjectAs({});

    expect(service.current()?.id).not.toEqual(project.id);
    expect(service.canonicalPath()).toEqual("/mem/b.nosvg");
  });

  it("never silently overwrites an external change and pauses autosave", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    await service.saveProjectAs({});

    port.seed("/mem/site.nosvg", service.current()!);
    const coordinator = service.coordinator();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Local edit" }, "Rename", "project.rename");

    await expect(service.saveProject()).rejects.toThrow();
    expect(service.hasExternalConflict()).toBe(true);
    expect(service.persistenceStatus()).toEqual("external-conflict");

    const persistedBefore = service.persistedRevision;
    coordinator?.commitMetadata({ ...coordinator.state, name: "Another edit" }, "Rename", "project.rename");
    await settle(100);
    expect(service.persistedRevision).toEqual(persistedBefore);

    service.resolveExternalConflict();
    expect(service.hasExternalConflict()).toBe(false);
  });

  it("failed saves keep dirty state and report save-error without tight retries", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port, undefined, { idleDebounceMs: 20, maxDirtyLatencyMs: 80 });
    service.createProject("Site");
    await service.saveProjectAs({});

    const persistedBefore = service.persistedRevision;
    port.saveProjectFile = () => Promise.reject(new Error("disk full"));
    const coordinator = service.coordinator();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Site v2" }, "Rename", "project.rename");

    await expect(service.saveProject()).rejects.toThrow("disk full");

    expect(service.persistedRevision).toEqual(persistedBefore);
    expect(service.persistenceStatus()).toEqual("save-error");
    expect(service.lastSaveError()).toContain("disk full");

    await settle(200);
    expect(service.persistedRevision).toEqual(persistedBefore);
    expect(service.persistenceStatus()).toEqual("save-error");
  });

  it("manual Save racing an already-scheduled autosave does not write the same revision twice", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    let writes = 0;
    const original = port.saveProjectFile.bind(port);

    port.saveProjectFile = async (request) => {
      writes += 1;

      return original(request);
    };

    const service = ProjectFileServiceFactory.create(port, undefined, { idleDebounceMs: 20, maxDirtyLatencyMs: 80 });
    service.createProject("Site");
    await service.saveProjectAs({});

    writes = 0;
    const coordinator = service.coordinator();
    coordinator?.commitMetadata({ ...coordinator.state, name: "Site v2" }, "Rename", "project.rename");

    await service.saveProject();
    await settle(100);

    expect(writes).toEqual(1);
    expect(service.persistedRevision).toEqual(service.revision);
  });
});
