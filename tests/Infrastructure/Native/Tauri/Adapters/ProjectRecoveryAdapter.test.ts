import { describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

import { ProjectRecoveryAdapter } from "@/Infrastructure/Native/Tauri/Adapters/ProjectRecoveryAdapter";

const NEVER_SAVED = {
  schema: 1,
  projectId: "project-1",
  projectName: "Sketch",
  revision: 4,
  persistedRevision: 0,
  snapshotAt: "2026-09-17T10:00:00Z",
};

describe("project recovery adapter", () => {
  it("reports a never-saved project's missing canonical path as null", async () => {
    invokeMock.mockResolvedValueOnce({ records: [NEVER_SAVED, { ...NEVER_SAVED, projectId: "project-2", canonicalPath: "/tmp/a.nosvg" }], diagnostics: [] });

    const listed = await ProjectRecoveryAdapter.create().listProjectRecovery();

    expect(listed.records.map((record) => record.canonicalPath)).toEqual([null, "/tmp/a.nosvg"]);
  });
});
