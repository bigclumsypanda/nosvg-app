import { describe, expect, it } from "vitest";

import { PI_ENABLED_MODELS_PREFERENCE_KEY } from "@/Application/Providers/Pi/Config/PiModelVisibilityConfig";
import type { PiModelVisibilityStorage } from "@/Application/Providers/Pi/Interfaces/PiModelVisibilityStorage";
import { PiModelVisibilityStore } from "@/Application/Providers/Pi/Models/PiModelVisibilityStore";

class MemoryStorage implements PiModelVisibilityStorage
{
  readonly values = new Map<string, string>();

  get(key: string): Promise<string | null>
  {
    return Promise.resolve(this.values.get(key) ?? null);
  }

  set(key: string, value: string): Promise<void>
  {
    this.values.set(key, value);

    return Promise.resolve();
  }
}

const NOW = (): string => "2026-09-17T00:00:00.000Z";

describe("PiModelVisibilityStore", () => {
  it("keeps every model off until the user switches one on", async () => {
    const store = new PiModelVisibilityStore(new MemoryStorage(), NOW);

    await expect(store.enabledModelIds("provider-a")).resolves.toEqual(new Set());
  });

  it("persists enabled models per provider and switches them off again", async () => {
    const storage = new MemoryStorage();
    const store = new PiModelVisibilityStore(storage, NOW);

    await store.setEnabled("provider-a", ["m1", "m2"], true);
    await store.setEnabled("provider-b", ["m1"], true);
    await store.setEnabled("provider-a", ["m1"], false);

    const reloaded = new PiModelVisibilityStore(storage, NOW);

    await expect(reloaded.enabledModelIds("provider-a")).resolves.toEqual(new Set(["m2"]));
    await expect(reloaded.enabledModelIds("provider-b")).resolves.toEqual(new Set(["m1"]));
  });

  it("does not duplicate an id that is enabled twice", async () => {
    const storage = new MemoryStorage();
    const store = new PiModelVisibilityStore(storage, NOW);

    await store.setEnabled("provider-a", ["m1"], true);
    await store.setEnabled("provider-a", ["m1"], true);

    expect(JSON.parse(storage.values.get(PI_ENABLED_MODELS_PREFERENCE_KEY) ?? "{}")).toEqual({ "provider-a": ["m1"] });
  });

  it("forgets a removed provider", async () => {
    const storage = new MemoryStorage();
    const store = new PiModelVisibilityStore(storage, NOW);

    await store.setEnabled("provider-a", ["m1"], true);
    await store.forgetProvider("provider-a");

    await expect(new PiModelVisibilityStore(storage, NOW).enabledModelIds("provider-a")).resolves.toEqual(new Set());
  });

  it("keeps only valid ids from malformed stored data", async () => {
    const storage = new MemoryStorage();
    storage.values.set(PI_ENABLED_MODELS_PREFERENCE_KEY, JSON.stringify({ "provider-a": ["m1", 7, null], "provider-b": "oops" }));
    const store = new PiModelVisibilityStore(storage, NOW);

    await expect(store.enabledModelIds("provider-a")).resolves.toEqual(new Set(["m1"]));
    await expect(store.enabledModelIds("provider-b")).resolves.toEqual(new Set());
  });

  it("works in memory without storage", async () => {
    const store = new PiModelVisibilityStore(undefined, NOW);

    await store.setEnabled("provider-a", ["m1"], true);

    await expect(store.enabledModelIds("provider-a")).resolves.toEqual(new Set(["m1"]));
  });
});
