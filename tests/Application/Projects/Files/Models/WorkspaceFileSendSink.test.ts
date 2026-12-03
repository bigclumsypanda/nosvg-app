import { describe, expect, it } from "vitest";

import { WorkspaceFileSendSink } from "@/Application/Projects/Files/Models/WorkspaceFileSendSink";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

describe("WorkspaceFileSendSink", () => {
  it("adds the readable files of a message as one Undo step and reports every refusal at once", async () => {
    const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({ name: "Send" }));

    const accessor: ProjectFileAccessor = {
      get: () => coordinator.state,
      update: (next, summary, scope) => {
        coordinator.commitMetadata(next, summary, scope);
      },
    };

    const reported: string[][] = [];
    const sink = new WorkspaceFileSendSink(new WorkspaceFileService(accessor, new MockNativeBridge()), (reasons) => reported.push([...reasons]));
    const revision = coordinator.revision;

    const files = await sink.add([
      { name: "brief.md", bytes: Promise.resolve(new TextEncoder().encode("# Brief")) },
      { name: "lost.md", bytes: Promise.reject(new Error("gone")) },
      { name: "notes.md", bytes: Promise.resolve(new TextEncoder().encode("# Notes")) },
    ]);

    expect(files.map((file) => file?.name ?? null)).toEqual(["brief.md", null, "notes.md"]);
    expect(coordinator.revision).toBe(revision + 1);
    expect(reported).toEqual([["lost.md: could not be read"]]);
  });
});
