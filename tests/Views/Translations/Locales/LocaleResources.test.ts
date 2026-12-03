import { describe, expect, it } from "vitest";

import { NAMESPACES, RESOURCES } from "@/Views/Translations/Locales";

function collectStrings(node: unknown, key: string, out: Map<string, string>): void
{
  if (typeof node === "string") {
    out.set(key, node);

    return;
  }

  if (typeof node !== "object" || node === null) {
    return;
  }

  for (const [childKey, child] of Object.entries(node)) {
    collectStrings(child, `${key}.${childKey}`, out);
  }
}

describe("English locale resources", () => {
  it("never ships an empty value or a value that is just its own key id", () => {
    const values = new Map<string, string>();

    for (const namespace of NAMESPACES) {
      collectStrings(RESOURCES.en[namespace], namespace, values);
    }

    const broken = [...values].filter(([key, value]) => value.trim() === "" || value === key || value === key.slice(key.indexOf(".") + 1));

    expect(broken).toEqual([]);
  });
});
