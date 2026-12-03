import { describe, expect, it } from "vitest";

import { ProjectRecoveryServiceFactory } from "@/Application/Projects/Recovery/Models/ProjectRecoveryServiceFactory";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { InMemoryProjectRecoveryPort } from "@test/Fakes/InMemoryProjectRecoveryPort";

async function settle(ms = 2200): Promise<void>
{
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe("ProjectRecoveryServiceFactory", () => {
  it("round-trips a multi-pack/multi-frame project through canonical serializer", async () => {
    const port = new InMemoryProjectRecoveryPort();
    const service = ProjectRecoveryServiceFactory.create(port);
    const project = ProjectFileFactory.create({ name: "Site" });
    service.scheduleSnapshot({ project, revision: 2, persistedRevision: 1, canonicalPath: null });
    await service.flushSnapshot(project.id);

    const opened = await port.openProjectRecovery(project.id);

    expect(opened.project.id).toEqual(project.id);
    expect(opened.project.packs).toHaveLength(project.packs.length);
    expect(opened.project.frames).toHaveLength(project.frames.length);
  });

  it("coalesces frequent commits and survives crash for unsaved projects", async () => {
    const port = new InMemoryProjectRecoveryPort();
    const service = ProjectRecoveryServiceFactory.create(port);
    const project = ProjectFileFactory.create({ name: "Draft" });

    for (let revision = 2; revision <= 20; revision += 1) {
      service.scheduleSnapshot({ project, revision, persistedRevision: 0, canonicalPath: null });
    }

    await settle();
    expect(port.writes).toBeLessThanOrEqual(2);

    const scan = await service.scan();
    expect(scan.offers.length).toEqual(1);
    expect(scan.offers[0]?.meta.projectId).toEqual(project.id);
  });

  it("retires only recovery revisions actually persisted", async () => {
    const port = new InMemoryProjectRecoveryPort();
    const service = ProjectRecoveryServiceFactory.create(port);
    const project = ProjectFileFactory.create({ name: "Site" });
    service.scheduleSnapshot({ project, revision: 5, persistedRevision: 1, canonicalPath: "/mem/site.nosvg" });
    await service.flushSnapshot(project.id);

    await service.retire(project.id, 3);
    let scan = await service.scan();
    expect(scan.offers).toHaveLength(1);

    await service.retire(project.id, 5);
    scan = await service.scan();
    expect(scan.offers).toHaveLength(0);
  });

  it("retiring while a recovery write is still in flight does not resurrect the snapshot", async () => {
    const port = new InMemoryProjectRecoveryPort();
    const writeGate: { release: (() => void) | null } = { release: null };
    const originalWrite = port.writeProjectRecovery.bind(port);

    port.writeProjectRecovery = async (input) => {
      await new Promise<void>((resolve) => {
        writeGate.release = resolve;
      });

      await originalWrite(input);
    };

    const service = ProjectRecoveryServiceFactory.create(port);
    const project = ProjectFileFactory.create({ name: "Site" });

    service.scheduleSnapshot({ project, revision: 5, persistedRevision: 1, canonicalPath: "/mem/site.nosvg" });
    const flushed = service.flushSnapshot(project.id);
    await Promise.resolve();
    await Promise.resolve();
    expect(writeGate.release).not.toBeNull();

    const retired = service.retire(project.id, 5);
    writeGate.release?.();
    await Promise.all([flushed, retired]);

    const scan = await service.scan();
    expect(scan.offers).toHaveLength(0);
  });

  it("offers only snapshots genuinely newer than the canonical revision", async () => {
    const port = new InMemoryProjectRecoveryPort();
    const service = ProjectRecoveryServiceFactory.create(port);
    const project = ProjectFileFactory.create({ name: "Site" });
    service.scheduleSnapshot({ project, revision: 2, persistedRevision: 2, canonicalPath: "/mem/site.nosvg" });
    await service.flushSnapshot(project.id);

    const scan = await service.scan();
    expect(scan.offers).toHaveLength(0);
  });
});
