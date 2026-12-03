import { describe, expect, it } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PiCredentialStoreFactory } from "@/Infrastructure/Ai/Pi/Models/PiCredentialStoreFactory";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const FIXTURE_SECRET = "sk-nosvg-leak-fixture-4f7a9c2e";
const PROFILE_ID = "profile-leak-test";

describe("credential leak regression", () => {
  it("the fixture secret stays out of SQLite, app files, .nosvg documents and settings", async () => {
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const credentials = PiCredentialStoreFactory.create({ port: bridge, listProviderIds: () => Promise.resolve([PROFILE_ID]) });

    await persistence.providers.upsertProfile({
      id: PROFILE_ID,
      name: "Leak test provider",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      updatedAt: new Date(0).toISOString(),
    });

    await credentials.modify(PROFILE_ID, () => Promise.resolve({ type: "api_key", key: FIXTURE_SECRET }));
    await expect(credentials.read(PROFILE_ID)).resolves.toEqual({ type: "api_key", key: FIXTURE_SECRET });

    await persistence.preferences.set("appearance.theme", JSON.stringify({ theme: "dark" }), new Date(0).toISOString());
    await bridge.writeTextFile("settings.json", JSON.stringify({ window: { width: 1200, height: 800 } }));

    bridge.nextSavePick = { path: "/home/tester/icon.nosvg" };
    await bridge.pickSaveDocument();

    await bridge.saveDocument({
      path: "/home/tester/icon.nosvg",
      revision: 1,
      manifest: MockDocumentStore.createManifest({ layers: { "layer-1": { name: "Layer 1" } } }),
      artwork: MOCK_ARTWORK,
      preview: null,
      references: {},
      expectedFingerprint: null,
    });

    let databaseDump = "";
    const tables = await bridge.select("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");

    for (const table of tables) {
      const name = String(table["name"]);
      const rows = await bridge.select(`SELECT * FROM "${name}"`);
      databaseDump += JSON.stringify(rows);
    }

    expect(databaseDump).not.toContain("api_key");
    expect(databaseDump).not.toContain("authorization");

    const settingsFile = await bridge.readTextFile("settings.json");
    const document = await bridge.openDocument("/home/tester/icon.nosvg");
    const appDataDump = JSON.stringify(settingsFile);
    const documentDump = JSON.stringify(document.document);

    for (
      const [label, surface] of [
        ["SQLite index", databaseDump],
        ["app-data files", appDataDump],
        [".nosvg document", documentDump],
        ["preferences repository", JSON.stringify(await persistence.preferences.list())],
      ] as const
    ) {
      expect(surface.toLowerCase(), `${label} must not contain the credential fixture`).not.toContain(FIXTURE_SECRET.toLowerCase());
    }
  });
});
