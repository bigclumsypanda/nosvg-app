import { describe, expect, it, vi } from "vitest";

import { CURRENT_SCHEMA_VERSION, MIGRATIONS, SCHEMA_MIGRATIONS_BOOTSTRAP_SQL } from "@/Application/Persistence/Config/Migrations";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import { MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const T = (n: number): string => `2026-09-0${n}T12:00:00.000Z`;

async function readyService(bridge?: MockNativeBridge): Promise<DatabaseService>
{
  const service = DatabaseServiceFactory.create(bridge ?? new MockNativeBridge());
  const state = await service.init();
  expect(state.kind).toBe("ready");

  return service;
}

describe("DatabaseServiceFactory.create — initialization", () => {
  it("initializes only once for the shared app lifecycle", async () => {
    const bridge = new MockNativeBridge();
    const load = vi.spyOn(bridge, "load");
    const service = DatabaseServiceFactory.create(bridge);

    const [first, second] = await Promise.all([service.init(), service.init()]);
    const later = await service.init();

    expect(first).toEqual(second);
    expect(later).toEqual(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("creates the expected schema on a fresh database and reports ready", async () => {
    const bridge = new MockNativeBridge();
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state).toEqual({
      kind: "ready",
      schemaVersion: CURRENT_SCHEMA_VERSION,
      writable: true,
    });

    const applied = await service.schema.listAppliedMigrations();
    expect(applied.map((row) => row.version)).toEqual(MIGRATIONS.map((migration) => migration.version));
    expect(applied.every((row) => row.appliedAt.length > 0)).toBe(true);
  });

  it("simulated native failure (locked/unavailable DB) yields a diagnosable state", async () => {
    const bridge = new MockNativeBridge();
    bridge.failWith = new Error("database is locked");
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state.kind).toBe("unavailable");
    expect(state.writable).toBe(false);
    expect(state.detail).toContain("database is locked");
    expect(state.detail).toContain("Artwork is unaffected");

    await expect(service.documents.get("missing")).rejects.toMatchObject({ code: "db.unavailable" });
    await expect(service.documents.upsert({ id: "p1", filePath: "/x", fileName: "x", updatedAt: T(1) })).rejects.toMatchObject({ code: "db.unavailable" });
  });

  it("simulated migration failure yields a degraded, diagnosable, read-only state", async () => {
    const bridge = new MockNativeBridge();
    await bridge.execute("CREATE TABLE preferences (wrong_shape TEXT NOT NULL)");
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state.kind).toBe("degraded");
    expect(state.writable).toBe(false);
    expect(state.detail).toContain("migration failed");
    expect(state.detail).toContain("Artwork is unaffected");

    const rows = await bridge.select("SELECT COUNT(*) AS count FROM schema_migrations");
    expect(Number(rows[0]?.["count"])).toBe(0);
    const tables = await bridge.select(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`);
    expect(tables.map((row) => row["name"])).not.toContain("projects");
    expect(tables.map((row) => row["name"])).not.toContain("documents");
  });

  it("a future schema version opens in degraded read-only mode, never downgrades", async () => {
    const bridge = new MockNativeBridge();
    await bridge.execute(SCHEMA_MIGRATIONS_BOOTSTRAP_SQL);
    await bridge.execute("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)", [99, "future", "2026-09-04T00:00:00.000Z"]);
    const service = DatabaseServiceFactory.create(bridge);

    const state = await service.init();

    expect(state.kind).toBe("degraded");
    expect(state.schemaVersion).toBe(99);
    expect(state.writable).toBe(false);
    expect(state.detail).toContain("99");

    expect(await service.schema.getCurrentVersion()).toBe(99);
    await expect(service.documents.upsert({ id: "p1", filePath: "/x", fileName: "x", updatedAt: T(1) })).rejects.toMatchObject({ code: "db.readonly" });
  });
});

describe("documents/recents repositories", () => {
  it("records last-known file observations and lists them back", async () => {
    const service = await readyService();

    await service.documents.upsert({
      id: "doc-1",
      filePath: "/srv/icons/plus.nosvg",
      fileName: "plus.nosvg",
      updatedAt: T(1),
    });

    await service.documents.upsert({
      id: "doc-2",
      filePath: "/tmp/standalone.nosvg",
      fileName: "standalone.nosvg",
      updatedAt: T(1),
    });

    expect((await service.documents.get("doc-1"))?.fileName).toBe("plus.nosvg");
    expect((await service.documents.findByPath("/tmp/standalone.nosvg"))?.id).toBe("doc-2");
  });

  it("recent ordering is newest-first and re-opening bumps the counter", async () => {
    const service = await readyService();

    for (const id of ["a", "b", "c"]) {
      await service.documents.upsert({
        id,
        filePath: `/docs/${id}.nosvg`,
        fileName: `${id}.nosvg`,
        updatedAt: T(1),
      });
    }

    await service.recents.recordOpen("a", T(1));
    await service.recents.recordOpen("b", T(2));
    await service.recents.recordOpen("a", T(3));

    const recents = await service.recents.list(10);
    expect(recents.map((entry) => entry.documentId)).toEqual(["a", "b"]);
    expect(recents[0]?.openCount).toBe(2);
    expect(recents[0]?.openedAt).toBe(T(3));
  });
});

describe("chat repository — transactional commit", () => {
  it("commits a message with related tool events atomically and bumps the session", async () => {
    const service = await readyService();

    await service.chat.createSession({
      id: "session-1",
      title: "Fix the logo",
      createdAt: T(1),
      updatedAt: T(1),
      projectId: "project-1",
      packId: "pack-1",
      frameId: null,
    });

    await service.chat.commitMessage("session-1", {
      id: "msg-1",
      role: "assistant",
      content: "I will edit the layer",
      createdAt: T(2),
      toolEvents: [
        { id: "evt-1", toolName: "edit_layer", args: '{"layer":"logo"}', createdAt: T(2) },
        { id: "evt-2", toolName: "set_fill", result: "ok", createdAt: T(2) },
      ],
    }, T(3));

    const messages = await service.chat.listMessages("session-1");
    expect(messages.map((msg) => msg.id)).toEqual(["msg-1"]);
    const events = await service.chat.listToolEvents("msg-1");
    expect(events.map((event) => event.id)).toEqual(["evt-1", "evt-2"]);
    expect((await service.chat.getSession("session-1"))?.updatedAt).toBe(T(3));
  });

  it("rolls back the whole commit when a later step fails (no partial rows)", async () => {
    const service = await readyService();

    await service.chat.createSession({
      id: "session-1",
      title: "",
      createdAt: T(1),
      updatedAt: T(1),
      projectId: "project-1",
      packId: "pack-1",
      frameId: null,
    });

    await service.chat.commitMessage("session-1", {
      id: "msg-1",
      role: "assistant",
      content: "first",
      createdAt: T(2),
      toolEvents: [{ id: "evt-1", toolName: "edit_layer", createdAt: T(2) }],
    }, T(3));

    await expect(service.chat.commitMessage("session-1", {
      id: "msg-2",
      role: "assistant",
      content: "second",
      createdAt: T(3),
      toolEvents: [{ id: "evt-1", toolName: "edit_layer", createdAt: T(3) }],
    }, T(4))).rejects.toMatchObject({ code: "db.constraint" });

    expect(await service.chat.listMessages("session-1")).toHaveLength(1);
    expect((await service.chat.getSession("session-1"))?.updatedAt).toBe(T(3));
  });

  it("rejects references to unknown sessions and documents (FK integrity)", async () => {
    const service = await readyService();

    await expect(service.chat.commitMessage("no-such-session", {
      id: "msg-x",
      role: "user",
      content: "hello",
      createdAt: T(1),
    })).rejects.toMatchObject({ code: "db.constraint" });

    await expect(service.recents.recordOpen("no-such-document", T(1))).rejects.toMatchObject({
      code: "db.constraint",
    });
  });

  it("deletes a session with its messages and tool events without FK enforcement", async () => {
    // The production SQL pool may not enable foreign_keys: FK enforcement is off to prove explicit deletes, not ON DELETE CASCADE.
    const bridge = new MockNativeBridge();
    const service = await readyService(bridge);
    await bridge.execute("PRAGMA foreign_keys = OFF");

    await service.chat.createSession({
      id: "session-1",
      title: "",
      createdAt: T(1),
      updatedAt: T(1),
      projectId: "project-1",
      packId: "pack-1",
      frameId: null,
    });

    await service.chat.commitMessage("session-1", {
      id: "msg-1",
      role: "assistant",
      content: "first",
      createdAt: T(2),
      toolEvents: [{ id: "evt-1", toolName: "edit_layer", createdAt: T(2) }],
    }, T(3));

    await service.chat.deleteSession("session-1");

    expect(await service.chat.getSession("session-1")).toBeNull();
    expect(await service.chat.listMessages("session-1")).toEqual([]);
    expect(await service.chat.listToolEvents("msg-1")).toEqual([]);
  });
});

describe("stale-file reconciliation", () => {
  it("marks index rows missing and never touches canonical artwork", async () => {
    const bridge = new MockNativeBridge({
      files: {
        "/srv/icons/plus.svg": MockDocumentStore.encodeMock({
          manifest: MockDocumentStore.createManifest(),
          artwork: "<svg>canonical-artwork</svg>",
        }),
        "/srv/icons/unrelated.svg": MockDocumentStore.encodeMock({
          manifest: MockDocumentStore.createManifest(),
          artwork: "<svg>other-user-content</svg>",
        }),
      },
      scopes: { projectRoots: ["/srv/icons"] },
    });

    const service = await readyService(bridge);

    await service.documents.upsert({
      id: "doc-1",
      filePath: "/srv/icons/plus.svg",
      fileName: "plus.svg",
      updatedAt: T(1),
    });

    await service.recents.recordOpen("doc-1", T(2));

    const reconciled = await service.documents.reconcileMissingPath("/srv/icons/plus.svg", T(3));

    expect(reconciled).toBe(1);
    const doc = await service.documents.get("doc-1");
    expect(doc?.isMissing).toBe(true);
    expect(await service.recents.get("doc-1")).toBeNull();

    const untouched = await bridge.openDocument("/srv/icons/plus.svg");
    expect(untouched.document.artwork).toBe("<svg>canonical-artwork</svg>");
    const unrelated = await bridge.openDocument("/srv/icons/unrelated.svg");
    expect(unrelated.document.artwork).toBe("<svg>other-user-content</svg>");
  });

  it("recovers index rows through later relinking (mark present + relink)", async () => {
    const service = await readyService();

    await service.documents.upsert({
      id: "doc-1",
      filePath: "/srv/icons/plus.nosvg",
      fileName: "plus.nosvg",
      updatedAt: T(1),
    });

    await service.documents.markMissing("doc-1", T(2));

    expect((await service.documents.get("doc-1"))?.isMissing).toBe(true);

    await service.documents.markPresent("doc-1", T(3));
    await service.documents.relinkPath("doc-1", "/moved/icons/plus.nosvg", "plus.nosvg", T(4));

    expect((await service.documents.get("doc-1"))?.isMissing).toBe(false);
    expect((await service.documents.get("doc-1"))?.filePath).toBe("/moved/icons/plus.nosvg");
  });
});

describe("provider repository — no secrets", () => {
  it("persists profiles and models", async () => {
    const service = await readyService();

    await service.providers.upsertProfile({
      id: "profile-1",
      name: "My OpenAI",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      updatedAt: T(1),
    });

    await service.providers.upsertModel({
      id: "model-1",
      profileId: "profile-1",
      modelId: "gpt-4o",
      displayName: "GPT-4o",
      contextWindow: 128000,
    });

    const profile = await service.providers.getProfile("profile-1");

    expect(profile).toMatchObject({
      id: "profile-1",
      providerType: "openai-compatible",
      baseUrl: "https://api.openai.com/v1",
      isDefault: false,
    });

    const models = await service.providers.listModels("profile-1");
    expect(models[0]?.contextWindow).toBe(128000);
  });

  it("persists normalized model metadata and per-profile cache timestamps", async () => {
    const service = await readyService();

    await service.providers.upsertProfile({
      id: "profile-cache",
      name: "Cache",
      providerType: "local",
      baseUrl: "http://localhost:11434/v1",
      updatedAt: T(1),
    });

    await service.providers.upsertModel({
      id: "profile-cache:vendor/model:latest",
      profileId: "profile-cache",
      modelId: "vendor/model:latest",
      rawId: "models/vendor/model:latest",
      source: "manual",
      discoveryStatus: "not-currently-discovered",
      metadata: { family: "llama", nested: null },
      capabilities: {
        supportsToolCalling: null,
        supportsImageInput: null,
        contextWindowTokens: 32_000,
        maxOutputTokens: null,
        notes: [],
      },
      capabilitySource: "default",
      createdAt: T(1),
    });

    await service.providers.setModelCacheState!("profile-cache", {
      status: "success",
      lastAttemptedAt: T(2),
      lastRefreshedAt: T(2),
      modelCount: 1,
    });

    await expect(service.providers.listModels("profile-cache")).resolves.toMatchObject([
      {
        modelId: "vendor/model:latest",
        rawId: "models/vendor/model:latest",
        source: "manual",
        discoveryStatus: "not-currently-discovered",
        metadata: { family: "llama" },
        capabilities: { contextWindowTokens: 32_000 },
      },
    ]);

    await expect(service.providers.getModelCacheState!("profile-cache")).resolves.toMatchObject({
      status: "success",
      lastRefreshedAt: T(2),
      modelCount: 1,
    });
  });

  it("persists automatic capabilities separately from overrides and invalidates verification", async () => {
    const service = await readyService();

    for (const profileId of ["profile-capabilities-a", "profile-capabilities-b"]) {
      await service.providers.upsertProfile({
        id: profileId,
        name: profileId,
        providerType: "local",
        baseUrl: "http://localhost:11434/v1",
        updatedAt: T(1),
      });
    }

    await service.providers.upsertModel({
      id: "profile-capabilities-a:shared-model",
      profileId: "profile-capabilities-a",
      modelId: "shared-model",
      automaticCapabilities: {
        supportsToolCalling: "yes",
        supportsImageInput: "unknown",
        contextWindowTokens: 128_000,
        maxOutputTokens: 8_192,
        notes: [],
        lastVerifiedAt: T(2),
      },
      capabilityOverrides: { supportsToolCalling: "no" },
      lastVerifiedAt: T(2),
      createdAt: T(1),
    });

    await service.providers.upsertModel({
      id: "profile-capabilities-b:shared-model",
      profileId: "profile-capabilities-b",
      modelId: "shared-model",
      automaticCapabilities: {
        supportsToolCalling: "unknown",
        supportsImageInput: "yes",
        contextWindowTokens: 16_000,
        maxOutputTokens: 2_000,
        notes: [],
      },
      createdAt: T(1),
    });

    const first = (await service.providers.listModels("profile-capabilities-a"))[0]!;
    const second = (await service.providers.listModels("profile-capabilities-b"))[0]!;
    expect(first.capabilities.supportsToolCalling).toBe("no");
    expect(first.automaticCapabilities?.supportsToolCalling).toBe("yes");
    expect(first.capabilityProvenance?.supportsToolCalling).toBe("override");
    expect(second.capabilities.supportsToolCalling).toBe("unknown");
    expect(second.capabilities.supportsImageInput).toBe("yes");

    await service.providers.invalidateCapabilityVerification!("profile-capabilities-a");
    const invalidated = (await service.providers.listModels("profile-capabilities-a"))[0]!;
    expect(invalidated.lastVerifiedAt).toBeNull();
    expect(invalidated.capabilities.lastVerifiedAt).toBeNull();
    expect(invalidated.automaticCapabilities?.lastVerifiedAt).toBeNull();

    await service.providers.upsertModel({
      ...invalidated,
      automaticCapabilities: {
        ...invalidated.automaticCapabilities!,
        supportsToolCalling: "unknown",
      },
      capabilityOverrides: {},
      lastVerifiedAt: null,
    });

    const reset = (await service.providers.listModels("profile-capabilities-a"))[0]!;
    expect(reset.capabilities.supportsToolCalling).toBe("unknown");
    expect(reset.capabilityOverrides).toEqual({});
  });

  it("rejects credential-bearing provider URLs before a profile row is written", async () => {
    const bridge = new MockNativeBridge();
    const service = await readyService(bridge);

    for (
      const [id, baseUrl] of [
        ["embedded", "https://sk-sentinel-secret@api.example.test/v1"],
        ["query", "https://api.example.test/v1?api_key=sk-sentinel-secret"],
        ["bare-key", "https://api.example.test/v1?key=sk-sentinel-secret"],
      ] as const
    ) {
      await expect(service.providers.upsertProfile({
        id,
        name: id,
        providerType: "openai-compatible",
        baseUrl,
        updatedAt: T(1),
      })).rejects.toMatchObject({ code: "destination.invalid" });
    }

    await expect(bridge.select("SELECT * FROM provider_profiles")).resolves.toEqual([]);
  });

  it("keeps exactly one default profile and one default model per profile", async () => {
    const service = await readyService();

    await service.providers.upsertProfile({
      id: "profile-a",
      name: "A",
      providerType: "local",
      baseUrl: "http://localhost:11434",
      isDefault: false,
      updatedAt: T(1),
    });

    await service.providers.upsertProfile({
      id: "profile-b",
      name: "B",
      providerType: "local",
      baseUrl: "http://localhost:11435",
      isDefault: true,
      updatedAt: T(2),
    });

    await service.providers.upsertProfile({
      id: "profile-a",
      name: "A",
      providerType: "local",
      baseUrl: "http://localhost:11434",
      isDefault: true,
      updatedAt: T(3),
    });

    expect((await service.providers.listProfiles()).filter((profile) => profile.isDefault)).toEqual([expect.objectContaining({ id: "profile-a" })]);

    await service.providers.upsertModel({
      id: "model-a",
      profileId: "profile-a",
      modelId: "first",
      isDefault: false,
      createdAt: T(1),
    });

    await service.providers.upsertModel({
      id: "model-b",
      profileId: "profile-a",
      modelId: "second",
      isDefault: true,
      createdAt: T(2),
    });

    await service.providers.upsertModel({
      id: "model-a",
      profileId: "profile-a",
      modelId: "first",
      isDefault: true,
      createdAt: T(3),
    });

    expect((await service.providers.listModels("profile-a")).filter((model) => model.isDefault)).toEqual([expect.objectContaining({ id: "model-a" })]);

    await service.providers.setDefaultModel("model-b");
    expect((await service.providers.listModels("profile-a")).filter((model) => model.isDefault)).toEqual([expect.objectContaining({ id: "model-b" })]);
  });

  it("rejects a model for an unknown profile without relying on FK enforcement", async () => {
    const service = await readyService();

    await expect(service.providers.upsertModel({
      id: "model-x",
      profileId: "no-such-profile",
      modelId: "m",
    })).rejects.toMatchObject({ code: "db.constraint" });
  });

  it("removes a profile with its models without FK enforcement", async () => {
    const bridge = new MockNativeBridge();
    const service = await readyService(bridge);
    await bridge.execute("PRAGMA foreign_keys = OFF");

    await service.providers.upsertProfile({
      id: "profile-1",
      name: "Local",
      providerType: "local",
      baseUrl: "http://localhost:11434",
      updatedAt: T(1),
    });

    await service.providers.upsertModel({
      id: "model-1",
      profileId: "profile-1",
      modelId: "m",
    });

    await service.providers.removeProfile("profile-1");

    expect(await service.providers.getProfile("profile-1")).toBeNull();
    expect(await service.providers.listModels("profile-1")).toEqual([]);
  });
});
