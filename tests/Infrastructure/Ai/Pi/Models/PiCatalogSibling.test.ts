import type { Api, Model } from "@earendil-works/pi-ai";
import { describe, expect, it } from "vitest";

import { PiCatalogSibling } from "@/Infrastructure/Ai/Pi/Models/PiCatalogSibling";

const catalog = ["claude-haiku-4-5", "claude-haiku-4-5-20251001", "claude-haiku-5-5", "claude-opus-5", "claude-opus-5-5", "claude-opus-4-8", "gpt-5.5", "gpt-5-mini", "gpt-5.5-mini"]
  .map((id) => ({ id }) as Model<Api>);

describe("PiCatalogSibling", () => {
  it("takes the newest cataloged model of the same family, else of the same brand, never a dated snapshot", () => {
    expect(PiCatalogSibling.of(catalog, "claude-haiku-6")?.id).toBe("claude-haiku-5-5");
    expect(PiCatalogSibling.of(catalog, "claude-opus-6-1")?.id).toBe("claude-opus-5-5");
    expect(PiCatalogSibling.of(catalog, "gpt-5.6-mini")?.id).toBe("gpt-5.5-mini");
    expect(PiCatalogSibling.of(catalog, "claude-sonnet-6")?.id).toBe("claude-haiku-5-5");
    expect(PiCatalogSibling.of(catalog, "gemini-3-pro")).toBeUndefined();
  });
});
