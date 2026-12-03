import { describe, expect, it } from "vitest";

import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

describe("ProjectFileFactory", () => {
  it("creates one in-memory project with one pack and one frame", () => {
    const project = ProjectFileFactory.create({});

    expect(project.packs).toHaveLength(1);
    expect(project.frames).toHaveLength(1);
    expect(project.packs[0]?.frameOrder).toEqual([project.frames[0]?.id]);
    expect(project.frames[0]?.packId).toEqual(project.packs[0]?.id);
  });
});
