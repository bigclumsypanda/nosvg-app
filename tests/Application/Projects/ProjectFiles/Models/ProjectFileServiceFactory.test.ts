import { describe, expect, it } from "vitest";

import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

describe("ProjectFileServiceFactory", () => {
  it("creates one pack + one frame and saves it as one file", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port);
    const project = service.createProject("Site");

    expect(project.packs).toHaveLength(1);
    expect(project.frames).toHaveLength(1);

    const saved = await service.saveProjectAs({});

    expect(saved?.path).toEqual("/mem/site.nosvg");
    expect(service.persistedRevision).toEqual(service.revision);
  });

  it("keeps ProjectId on first save and branches it on Save As with a path", async () => {
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);
    const project = service.createProject("Site");
    port.nextPickedPath = "/mem/a.nosvg";
    await service.saveProjectAs({});

    expect(service.current()?.id).toEqual(project.id);
    expect(service.canonicalPath()).toEqual("/mem/a.nosvg");

    port.nextPickedPath = "/mem/b.nosvg";
    const branched = await service.saveProjectAs({});

    expect(branched?.branchedFrom).toEqual(project.id);
    expect(service.current()?.id).not.toEqual(project.id);
    expect(service.current()?.name).toEqual("b");
    expect(service.canonicalPath()).toEqual("/mem/b.nosvg");
  });

  it("round-trips through close/reopen with stable ids", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port);
    const project = service.createProject("Site");
    await service.saveProjectAs({});

    const reopened = ProjectFileServiceFactory.create(port);
    const restored = await reopened.openProject("/mem/site.nosvg");

    expect(restored.id).toEqual(project.id);
    expect(restored.frames.map((frame) => frame.id)).toEqual(project.frames.map((frame) => frame.id));
  });

  it("emits project-persisted on save and Save As so autosave/UI consumers can tell edits apart from saves", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    const events: string[] = [];
    service.subscribe((event) => events.push(event.type));

    const savedAs = await service.saveProjectAs({});

    expect(events).toContain("project-persisted");
    expect(savedAs).not.toBeNull();

    events.length = 0;
    await service.saveProject();

    expect(events).toContain("project-persisted");
  });

  it("reports the final saved status to subscribers once Save and Save As finish", async () => {
    const port = new InMemoryProjectFilePort();
    port.nextPickedPath = "/mem/site.nosvg";
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    const statuses: string[] = [];

    service.subscribe((event) => {
      if (event.type === "project-persistence") {
        statuses.push(event.status);
      }
    });

    await service.saveProjectAs({});
    expect(statuses.at(-1)).toBe("saved");

    statuses.length = 0;
    await service.saveProject();
    expect(statuses).toContain("saving");
    expect(statuses.at(-1)).toBe("saved");
    expect(service.persistenceStatus()).toBe("saved");
  });
});
