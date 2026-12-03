import { describe, expect, it } from "vitest";

import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { ScopedRunContextFactory } from "@/Views/Models/Chat/Runtime/ScopedRunContextFactory";

describe("ScopedRunContextFactory", () => {
  it("exposes only the active pack with pack chat scope", () => {
    const project = ProjectFileFactory.create({});
    const packId = project.packs[0]?.id;

    if (packId === undefined) {
      throw new Error("expected one pack");
    }

    const context = ScopedRunContextFactory.create({
      project,
      packId,
      coordinator: () => null,
    });

    expect(context?.packId).toBe(packId);
    expect(context?.frames.length).toBeGreaterThan(0);
    expect(context?.frames.every((frame) => frame.packId === packId)).toBe(true);
  });

  it("fails closed for an unknown pack", () => {
    const project = ProjectFileFactory.create({});

    expect(ScopedRunContextFactory.create({
      project,
      packId: "missing-pack",
      coordinator: () => null,
    })).toBeNull();
  });
});
