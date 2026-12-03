import { describe, expect, it } from "vitest";

import { DEFAULT_NEW_FRAME_SIZE, NEW_FRAME_SIZE_SETTING_KEY } from "@/Domain/Project/Config/NewFrameSizeConfig";
import { NewFrameSize } from "@/Domain/Project/Models/NewFrameSize";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

const NOW = "2026-09-24T00:00:00.000Z";

describe("NewFrameSize", () => {
  it("falls back to the default size when the project has not chosen one", () => {
    expect(NewFrameSize.of(ProjectFileFactory.create({}))).toEqual(DEFAULT_NEW_FRAME_SIZE);
  });

  it("stores the size in the portable project settings", () => {
    const project = NewFrameSize.withSize(ProjectFileFactory.create({}), { width: 1024, height: 1024 }, NOW);

    expect(NewFrameSize.of(project)).toEqual({ width: 1024, height: 1024 });
    expect(project.projectSettings[NEW_FRAME_SIZE_SETTING_KEY]).toEqual({ width: 1024, height: 1024 });
    expect(project.updatedAt).toBe(NOW);
  });

  it("rejects sizes outside the frame limits", () => {
    const project = ProjectFileFactory.create({});

    expect(() => NewFrameSize.withSize(project, { width: 4, height: 600 }, NOW)).toThrow(RangeError);
    expect(() => NewFrameSize.withSize(project, { width: 800.5, height: 600 }, NOW)).toThrow(RangeError);
  });

  it("ignores an invalid stored value from an untrusted file", () => {
    const project = { ...ProjectFileFactory.create({}), projectSettings: { [NEW_FRAME_SIZE_SETTING_KEY]: { width: "big", height: 99999999 } } };

    expect(NewFrameSize.of(project)).toEqual(DEFAULT_NEW_FRAME_SIZE);
  });
});
