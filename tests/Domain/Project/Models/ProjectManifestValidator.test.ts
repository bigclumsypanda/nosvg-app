import { describe, expect, it } from "vitest";

import { ProjectManifestMapper } from "@/Application/Projects/ProjectFiles/Models/ProjectManifestMapper";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { ProjectManifestValidator } from "@/Domain/Project/Models/ProjectManifestValidator";

describe("ProjectManifestValidator", () => {
  it("accepts a fresh project manifest", () => {
    const project = ProjectFileFactory.create({});

    expect(ProjectManifestValidator.validate(ProjectManifestMapper.toManifest(project))).toEqual([]);
  });

  it("rejects duplicate frame ids and unassigned frames", () => {
    const project = ProjectFileFactory.create({});
    const manifest = ProjectManifestMapper.toManifest(project);
    const frame = manifest.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    const duplicated = { ...manifest, frames: [frame, frame] };

    expect(ProjectManifestValidator.validate(duplicated).some((issue) => issue.includes("duplicate frame id"))).toBe(true);

    const unassigned = {
      ...manifest,
      frames: [{ ...frame }],
      packs: manifest.packs.map((pack) => ({ ...pack, frameOrder: [] })),
    };

    expect(ProjectManifestValidator.validate(unassigned).some((issue) => issue.includes("not assigned"))).toBe(true);
  });

  it("rejects non-finite and out-of-range rects", () => {
    const project = ProjectFileFactory.create({});
    const manifest = ProjectManifestMapper.toManifest(project);
    const frame = manifest.frames[0];

    if (frame === undefined) {
      throw new Error("expected one frame");
    }

    const bad = { ...manifest, frames: [{ ...frame, rect: { ...frame.rect, width: Number.NaN } }] };

    expect(ProjectManifestValidator.validate(bad).length).toBeGreaterThan(0);
  });
});
