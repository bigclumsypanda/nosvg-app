import { describe, expect, it } from "vitest";

import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
const NOTES = new TextEncoder().encode("# Brief");

function harness(): { readonly coordinator: ProjectTransactionCoordinator; readonly service: WorkspaceFileService; readonly bridge: MockNativeBridge }
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({ name: "Files" }));
  const bridge = new MockNativeBridge();

  const accessor: ProjectFileAccessor = {
    get: () => coordinator.state,
    update: (next, summary, scope) => {
      coordinator.commitMetadata(next, summary, scope);
    },
  };

  return { coordinator, service: new WorkspaceFileService(accessor, bridge), bridge };
}

describe("WorkspaceFileService", () => {
  it("adds a batch as one Undo step, refuses what the store refuses and keeps the bytes readable", async () => {
    const { coordinator, service } = harness();
    const before = coordinator.revision;

    const result = await service.add([{ name: "logo.svg", bytes: SVG }, { name: "brief.md", bytes: NOTES }, { name: "virus.exe", bytes: NOTES }]);

    expect(result.added.map((file) => file.name)).toEqual(["logo.svg", "brief.md"]);
    expect(result.rejected).toHaveLength(1);
    expect(coordinator.revision).toBe(before + 1);
    const [logo] = service.list();

    if (logo === undefined) {
      throw new Error("expected the logo in the project");
    }

    expect(await service.read(logo)).toEqual(SVG);

    coordinator.undo();

    expect(service.list()).toEqual([]);
  });

  it("adds nothing again for content the project holds, and renames and removes as Undo steps", async () => {
    const { coordinator, service } = harness();

    const first = await service.add([{ name: "logo.svg", bytes: SVG }]);
    const id = first.added[0]?.id ?? "";

    const revision = coordinator.revision;
    const again = await service.add([{ name: "copy.svg", bytes: SVG }]);

    expect(again.added.map((file) => file.id)).toEqual([id]);
    expect(coordinator.revision).toBe(revision);

    service.rename(id, "mark");
    service.remove([id]);

    expect(service.list()).toEqual([]);

    coordinator.undo();

    expect(service.list().map((file) => file.name)).toEqual(["mark.svg"]);
  });
});
