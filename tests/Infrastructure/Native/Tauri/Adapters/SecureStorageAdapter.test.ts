import { describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

import { SecureStorageAdapter } from "@/Infrastructure/Native/Tauri/Adapters/SecureStorageAdapter";

describe("secure storage adapter command contract", () => {
  it("maps provider-credential reads to the narrow secure command", async () => {
    invokeMock.mockResolvedValueOnce("sk-secret");

    const adapter = SecureStorageAdapter.create();
    await expect(adapter.getProviderCredential("profile-1")).resolves.toBe("sk-secret");

    expect(invokeMock).toHaveBeenCalledWith("secure.get_provider_credential", {
      request: { profileId: "profile-1" },
    });
  });

  it("maps a credential presence probe to the narrow secure command", async () => {
    invokeMock.mockResolvedValueOnce(true);

    const adapter = SecureStorageAdapter.create();
    await expect(adapter.hasProviderCredential("profile-1")).resolves.toBe(true);

    expect(invokeMock).toHaveBeenCalledWith("secure.has_provider_credential", {
      request: { profileId: "profile-1" },
    });
  });

  it("maps an absent secure-storage record to null", async () => {
    invokeMock.mockResolvedValueOnce(null);

    const adapter = SecureStorageAdapter.create();
    await expect(adapter.getProviderCredential("profile-1")).resolves.toBeNull();
  });

  it("maps provider-credential writes to the narrow secure command", async () => {
    invokeMock.mockResolvedValueOnce(undefined);

    const adapter = SecureStorageAdapter.create();
    await expect(adapter.setProviderCredential("profile-1", "sk-secret")).resolves.toBeUndefined();

    expect(invokeMock).toHaveBeenCalledWith("secure.set_provider_credential", {
      request: { profileId: "profile-1", value: "sk-secret" },
    });
  });

  it("maps provider-credential deletion to the narrow secure command", async () => {
    invokeMock.mockResolvedValueOnce(undefined);

    const adapter = SecureStorageAdapter.create();
    await expect(adapter.deleteProviderCredential("profile-1")).resolves.toBeUndefined();

    expect(invokeMock).toHaveBeenCalledWith("secure.delete_provider_credential", {
      request: { profileId: "profile-1" },
    });
  });

  it("maps a native secure-store denial into a typed SecurityError", async () => {
    invokeMock.mockRejectedValueOnce({
      kind: "security",
      code: "secure.store_corrupt",
      message: "the Stronghold vault cannot be unlocked",
      operation: "secure.get_provider_credential",
    });

    const adapter = SecureStorageAdapter.create();

    await expect(adapter.getProviderCredential("profile-1")).rejects.toMatchObject({
      code: "secure.store_corrupt",
      operation: "secure.get_provider_credential",
    });
  });
});
