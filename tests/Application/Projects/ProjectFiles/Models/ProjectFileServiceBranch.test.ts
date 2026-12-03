import { describe, expect, it, vi } from "vitest";

import { ProjectFileSerializer } from "@/Application/Projects/ProjectFiles/Models/ProjectFileSerializer";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";
import { InMemoryProjectRecoveryPort } from "@test/Fakes/InMemoryProjectRecoveryPort";

async function firstSaved(port: InMemoryProjectFilePort, path: string)
{
  const service = ProjectFileServiceFactory.create(port);
  const project = service.createProject("Site");
  port.nextPickedPath = path;
  await service.saveProjectAs({});

  return { service, project };
}

describe("ProjectFileServiceFactory Save As branch", () => {
  it("suggests the project name on first save and a copy name on branch", async () => {
    const port = new InMemoryProjectFilePort();
    const { service } = await firstSaved(port, "/mem/site.nosvg");

    expect(port.lastSuggestedName).toBe("Site");

    port.nextPickedPath = "/mem/other.nosvg";
    await service.saveProjectAs({});

    expect(port.lastSuggestedName).toBe("Site copy");
  });

  it("branches into a new id named from the picked file and leaves the original stored file alone", async () => {
    const port = new InMemoryProjectFilePort();
    const { service, project } = await firstSaved(port, "/mem/castle.nosvg");
    const revision = service.revision;
    const events: string[] = [];
    service.subscribe((event) => events.push(event.type));

    port.nextPickedPath = "/mem/castle night.nosvg";
    const outcome = await service.saveProjectAs({});

    expect(outcome?.branchedFrom).toEqual(project.id);

    const current = service.current();

    expect(current?.id).not.toEqual(project.id);
    expect(current?.name).toBe("castle night");
    expect(service.canonicalPath()).toBe("/mem/castle night.nosvg");
    expect(service.revision).toBe(revision);
    expect(service.persistedRevision).toBe(revision);
    expect(service.persistenceStatus()).toBe("saved");
    expect(events).toContain("project-identity");
    expect(events).toContain("project-branched");

    const original = await port.openProjectFile("/mem/castle.nosvg");
    const branch = await port.openProjectFile("/mem/castle night.nosvg");

    expect(original.project.id).toEqual(project.id);
    expect(branch.project.id).toEqual(current?.id);
    expect(branch.project.name).toBe("castle night");
    expect(branch.project.frames.map((frame) => frame.id)).toEqual(project.frames.map((frame) => frame.id));
  });

  it("names the file a copy is made of, so the copy can take library files from it", async () => {
    const port = new InMemoryProjectFilePort();
    const { service } = await firstSaved(port, "/mem/castle.nosvg");

    expect(port.lastSourcePath).toBeNull();

    port.nextPickedPath = "/mem/castle copy.nosvg";
    await service.saveProjectAs({});

    expect(port.lastSourcePath).toBe("/mem/castle.nosvg");
  });

  it("carries unsaved changes into the branch only", async () => {
    const port = new InMemoryProjectFilePort();
    const { service } = await firstSaved(port, "/mem/a.nosvg");
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    coordinator.commitMetadata({ ...coordinator.state, name: "Dirty" }, "Rename project", "project.rename");

    port.nextPickedPath = "/mem/b.nosvg";
    await service.saveProjectAs({});

    const original = await port.openProjectFile("/mem/a.nosvg");
    const branch = await port.openProjectFile("/mem/b.nosvg");

    expect(original.project.name).toBe("Site");
    expect(branch.project.name).toBe("b");
    expect(branch.project.frames).toHaveLength(original.project.frames.length);
  });

  it("round-trips the branch through the canonical serializer", async () => {
    const port = new InMemoryProjectFilePort();
    const { service } = await firstSaved(port, "/mem/a.nosvg");

    port.nextPickedPath = "/mem/b.nosvg";
    await service.saveProjectAs({});

    const current = service.current();

    if (current === null) {
      throw new Error("expected an open branch");
    }

    expect(() => ProjectFileSerializer.assertRoundTrips(current, current.updatedAt)).not.toThrow();

    const reopened = await port.openProjectFile("/mem/b.nosvg");

    expect(reopened.project.id).toEqual(current.id);
    expect(reopened.project.name).toBe("b");
  });

  it("keeps id, path and dirty state when the branch write fails", async () => {
    const port = new InMemoryProjectFilePort();
    const { service, project } = await firstSaved(port, "/mem/a.nosvg");
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    coordinator.commitMetadata({ ...coordinator.state, name: "Dirty" }, "Rename project", "project.rename");
    const revision = service.revision;

    port.nextPickedPath = "/mem/b.nosvg";
    vi.spyOn(port, "saveProjectFile").mockRejectedValueOnce(new Error("disk full"));

    await expect(service.saveProjectAs({})).rejects.toThrow("disk full");

    expect(service.current()?.id).toEqual(project.id);
    expect(service.canonicalPath()).toBe("/mem/a.nosvg");
    expect(service.revision).toBe(revision);
    expect(service.persistenceStatus()).toBe("save-error");

    await expect(port.openProjectFile("/mem/b.nosvg")).rejects.toThrow();
  });

  it("changes nothing on dialog cancel", async () => {
    const port = new InMemoryProjectFilePort();
    const { service, project } = await firstSaved(port, "/mem/a.nosvg");

    port.nextPickedPath = null;
    const outcome = await service.saveProjectAs({});

    expect(outcome).toBeNull();
    expect(service.current()?.id).toEqual(project.id);
    expect(service.canonicalPath()).toBe("/mem/a.nosvg");
  });

  it("discards the original recovery snapshot and autosaves to the new path only", async () => {
    const port = new InMemoryProjectFilePort();
    const recoveryPort = new InMemoryProjectRecoveryPort();
    const service = ProjectFileServiceFactory.create(port, recoveryPort);
    const project = service.createProject("Site");
    port.nextPickedPath = "/mem/a.nosvg";
    await service.saveProjectAs({});

    recoveryPort.seed(project, {
      schema: 1,
      projectId: project.id,
      projectName: project.name,
      revision: service.revision,
      persistedRevision: 0,
      snapshotAt: new Date().toISOString(),
      canonicalPath: "/mem/a.nosvg",
    });

    port.nextPickedPath = "/mem/b.nosvg";
    await service.saveProjectAs({});

    await expect(recoveryPort.openProjectRecovery(project.id)).rejects.toThrow();
    await expect(recoveryPort.openProjectRecovery(service.current()?.id ?? project.id)).rejects.toThrow();

    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    coordinator.commitMetadata({ ...coordinator.state, name: "After branch" }, "Rename project", "project.rename");
    await service.saveProject();

    expect(service.canonicalPath()).toBe("/mem/b.nosvg");

    const original = await port.openProjectFile("/mem/a.nosvg");
    const branch = await port.openProjectFile("/mem/b.nosvg");

    expect(original.project.name).toBe("Site");
    expect(branch.project.name).toBe("After branch");
  });
});
