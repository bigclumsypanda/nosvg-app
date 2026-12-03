import { describe, expect, it, vi } from "vitest";

const { invokeMock } = vi.hoisted(() => ({ invokeMock: vi.fn() }));

vi.mock("@tauri-apps/api/core", () => ({ invoke: invokeMock }));

import { AppDataAdapter } from "@/Infrastructure/Native/Tauri/Adapters/AppDataAdapter";

describe("app data adapter command contract", () => {
  it("maps app-data operations to appdata.* commands", async () => {
    invokeMock.mockResolvedValueOnce({ path: "/app/data/prefs.json", content: "{}", sizeBytes: 2 });
    const adapter = AppDataAdapter.create();
    await expect(adapter.readTextFile("prefs.json")).resolves.toMatchObject({ content: "{}" });

    expect(invokeMock).toHaveBeenCalledWith("appdata.read_file", {
      request: { relativePath: "prefs.json" },
    });
  });
});
