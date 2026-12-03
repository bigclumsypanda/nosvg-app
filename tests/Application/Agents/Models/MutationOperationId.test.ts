import { describe, expect, it } from "vitest";

import { MutationOperationId } from "@/Application/Agents/Models/MutationOperationId";

describe("MutationOperationId", () => {
  it("derives a stable id for identical input", () => {
    const first = MutationOperationId.derive("create_layer", { name: "Sun", baseRevision: 4 });
    const second = MutationOperationId.derive("create_layer", { name: "Sun", baseRevision: 4 });

    expect(first).toBe(second);
    expect(first).toMatch(/^op-[0-9a-f]{8}$/);
  });

  it("differs when the revision advanced between intentional repeats", () => {
    const first = MutationOperationId.derive("create_layer", { name: "Sun", baseRevision: 4 });
    const second = MutationOperationId.derive("create_layer", { name: "Sun", baseRevision: 5 });

    expect(first).not.toBe(second);
  });

  it("differs across tools and payloads", () => {
    const create = MutationOperationId.derive("create_layer", { name: "Sun", baseRevision: 4 });
    const replace = MutationOperationId.derive("replace_layer", { name: "Sun", baseRevision: 4 });
    const other = MutationOperationId.derive("create_layer", { name: "Moon", baseRevision: 4 });

    expect(new Set([create, replace, other]).size).toBe(3);
  });
});
