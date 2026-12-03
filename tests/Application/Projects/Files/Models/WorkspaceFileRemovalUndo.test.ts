import { describe, expect, it } from "vitest";

import { WorkspaceFileRemovalUndo } from "@/Application/Projects/Files/Models/WorkspaceFileRemovalUndo";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

async function withFile(): Promise<{ readonly coordinator: ProjectTransactionCoordinator; readonly service: WorkspaceFileService }>
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({ name: "Undo" }));

  const accessor: ProjectFileAccessor = {
    get: () => coordinator.state,
    update: (next, summary, scope) => {
      coordinator.commitMetadata(next, summary, scope);
    },
  };

  const service = new WorkspaceFileService(accessor, new MockNativeBridge());

  await service.add([{ name: "brief.md", bytes: new TextEncoder().encode("# Brief") }]);

  return { coordinator, service };
}

describe("WorkspaceFileRemovalUndo", () => {
  it("undoes the delete while it is the newest step, and otherwise brings the file back without undoing the later step", async () => {
    const top = await withFile();
    const [brief] = top.service.list();

    if (brief === undefined) {
      throw new Error("expected the brief");
    }

    top.service.remove([brief.id]);
    WorkspaceFileRemovalUndo.bind(() => top.coordinator, top.service, [brief])();

    expect(top.service.list()).toEqual([brief]);
    expect(top.coordinator.canRedo).toBe(true);

    const later = await withFile();

    later.service.remove([brief.id]);

    const undo = WorkspaceFileRemovalUndo.bind(() => later.coordinator, later.service, [brief]);

    await later.service.add([{ name: "notes.md", bytes: new TextEncoder().encode("# Notes") }]);
    undo();

    expect(later.service.list().map((file) => file.name)).toEqual(["notes.md", "brief.md"]);
  });

  it("does nothing once another project is open", async () => {
    const first = await withFile();
    const other = await withFile();
    const [brief] = first.service.list();

    if (brief === undefined) {
      throw new Error("expected the brief");
    }

    first.service.remove([brief.id]);

    let current = first.coordinator;
    const undo = WorkspaceFileRemovalUndo.bind(() => current, first.service, [brief]);

    current = other.coordinator;
    undo();

    expect(first.service.list()).toEqual([]);
    expect(other.service.list()).toHaveLength(1);
  });
});
