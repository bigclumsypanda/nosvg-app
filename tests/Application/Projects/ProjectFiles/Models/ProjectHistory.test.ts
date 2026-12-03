import { describe, expect, it } from "vitest";

import { ProjectHistory } from "@/Application/Projects/ProjectFiles/Models/ProjectHistory";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import type { ProjectId } from "@/Domain/Project/Types/ProjectId";

describe("ProjectHistory", () => {
  it("rewrites metadata snapshots on both stacks and leaves frame items alone", () => {
    const history = new ProjectHistory();
    const before = ProjectFileFactory.create({ name: "Castle" });
    const after = { ...before, name: "Renamed" };
    history.push({ after, before, id: "m1", kind: "metadata", scope: "project.rename", summary: "Rename" });
    history.push({ frameId: "f1", id: "f1", kind: "frame", scope: "frame:f1", summary: "Frame edit" });

    history.popUndo();
    history.popUndo();

    expect(history.canUndo).toBe(false);

    const branchId = "branch-id" as ProjectId;
    history.rewriteSnapshots((snapshot) => ({ ...snapshot, id: branchId, name: "Branch" }));

    const redoneMetadata = history.popRedo();

    if (redoneMetadata?.kind !== "metadata") {
      throw new Error("expected the metadata item first");
    }

    expect(redoneMetadata.before.id).toBe(branchId);
    expect(redoneMetadata.before.name).toBe("Branch");
    expect(redoneMetadata.after.id).toBe(branchId);
    expect(redoneMetadata.after.name).toBe("Branch");

    const redoneFrame = history.popRedo();

    if (redoneFrame?.kind !== "frame") {
      throw new Error("expected the frame item second");
    }

    expect(redoneFrame.frameId).toBe("f1");
    expect(history.canRedo).toBe(false);
  });
});
