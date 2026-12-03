import { describe, expect, it } from "vitest";

import type { ProviderCredentialStorePort } from "@/Application/Ports/Interfaces/ProviderCredentialStorePort";
import { PiCredentialStoreFactory } from "@/Infrastructure/Ai/Pi/Models/PiCredentialStoreFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

function createStore(providerIds: readonly string[] = ["profile-1"])
{
  const bridge = new MockNativeBridge();

  return {
    bridge,
    store: PiCredentialStoreFactory.create({
      port: bridge,
      listProviderIds: () => Promise.resolve(providerIds),
    }),
  };
}

function delay(ms: number): Promise<void>
{
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("PiCredentialStoreFactory", () => {
  it("saves, reads and deletes an API key without exposing it in metadata", async () => {
    const { store } = createStore();

    await store.modify("profile-1", () => Promise.resolve({ type: "api_key", key: "sk-secret" }));

    await expect(store.read("profile-1")).resolves.toEqual({ type: "api_key", key: "sk-secret" });

    const infos = await store.list();
    expect(infos).toEqual([{ providerId: "profile-1", type: "api_key" }]);
    expect(JSON.stringify(infos)).not.toContain("sk-secret");

    await store.delete("profile-1");
    await expect(store.read("profile-1")).resolves.toBeUndefined();
    await expect(store.list()).resolves.toEqual([]);
  });

  it("lists only configured providers and returns no secret values", async () => {
    const { store } = createStore(["profile-1", "profile-2"]);
    await store.modify("profile-2", () => Promise.resolve({ type: "oauth", refresh: "r", access: "a", expires: 1 }));

    const infos = await store.list();
    expect(infos).toEqual([{ providerId: "profile-2", type: "oauth" }]);
    expect(JSON.stringify(infos)).not.toContain("access");
  });

  it("serializes concurrent modify calls so the second observes the first write", async () => {
    const { store } = createStore();
    const observed: string[] = [];

    const first = store.modify("profile-1", async (current) => {
      observed.push(current === undefined ? "first-none" : "first-present");
      await delay(10);

      return { type: "api_key", key: "A" };
    });

    const second = store.modify("profile-1", (current) => {
      observed.push(current?.type === "api_key" ? `second-${current.key}` : "second-none");

      return Promise.resolve({ type: "api_key", key: "B" });
    });

    await Promise.all([first, second]);

    expect(observed).toEqual(["first-none", "second-A"]);
    await expect(store.read("profile-1")).resolves.toEqual({ type: "api_key", key: "B" });
  });

  it("retries a compare-and-set conflict without losing the newer write", async () => {
    const bridge = new MockNativeBridge();
    let conflicts = 0;

    const port: ProviderCredentialStorePort = {
      getProviderCredential: (profileId) => bridge.getProviderCredential(profileId),
      hasProviderCredential: (profileId) => bridge.hasProviderCredential(profileId),
      setProviderCredential: (profileId, value) => bridge.setProviderCredential(profileId, value),
      deleteProviderCredential: (profileId) => bridge.deleteProviderCredential(profileId),
      readProviderCredentialRecord: (profileId) => bridge.readProviderCredentialRecord(profileId),
      writeProviderCredentialRecord: async (input) => {
        if (input.expectedRevision !== null && conflicts === 0) {
          conflicts += 1;

          await bridge.writeProviderCredentialRecord({
            profileId: input.profileId,
            value: JSON.stringify({ type: "api_key", key: "external" }),
            expectedRevision: null,
          });

          return { applied: false, revision: (await bridge.readProviderCredentialRecord(input.profileId)).revision };
        }

        return bridge.writeProviderCredentialRecord(input);
      },
    };

    const store = PiCredentialStoreFactory.create({
      port,
      listProviderIds: () => Promise.resolve(["profile-1"]),
    });

    await store.modify("profile-1", () => Promise.resolve({ type: "api_key", key: "mine" }));

    expect(conflicts).toBe(1);
    await expect(store.read("profile-1")).resolves.toEqual({ type: "api_key", key: "mine" });
  });

  it("decodes a legacy raw secret as an API key", async () => {
    const { bridge, store } = createStore();
    await bridge.setProviderCredential("profile-1", "legacy-raw-secret");

    await expect(store.read("profile-1")).resolves.toEqual({ type: "api_key", key: "legacy-raw-secret" });
  });

  it("leaves the credential unchanged when modify returns undefined", async () => {
    const { store } = createStore();
    await store.modify("profile-1", () => Promise.resolve({ type: "api_key", key: "keep" }));

    const result = await store.modify("profile-1", (current) => Promise.resolve(current));

    expect(result).toEqual({ type: "api_key", key: "keep" });
  });
});
