import { describe, expect, it } from "vitest";

import { MutationIdSlug } from "@/Application/Agents/Models/MutationIdSlug";

describe("MutationIdSlug", () => {
  it("keeps non-Latin names readable", () => {
    expect(MutationIdSlug.slug("Смайлик")).toBe("smaylik");
    expect(MutationIdSlug.slug("Фасад дома")).toBe("fasad-doma");
    expect(MutationIdSlug.slug("Café Door")).toBe("cafe-door");
  });

  it("falls back to a generic id when nothing readable remains", () => {
    expect(MutationIdSlug.slug("太阳")).toBe("layer");
    expect(MutationIdSlug.slug("  ")).toBe("layer");
  });
});
