import { describe, expect, it, vi } from "vitest";

import type { RecoverySnapshotInput } from "@/Application/Persistence/Interfaces/RecoverySnapshotInput";
import { DocumentRecoverySinkFactory } from "@/Application/Persistence/Recovery/DocumentRecoverySinkFactory";
import { RecoveryServiceFactory } from "@/Application/Persistence/Recovery/RecoveryServiceFactory";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const PROJECT = "/srv/project";
const DOC_UUID = "123e4567-e89b-12d3-a456-426614174000";
const SAVED_AT = "2026-09-04T09:00:00Z";

function snapshotInput(revision: number, persistedRevision: number, overrides: Partial<RecoverySnapshotInput> = {}): RecoverySnapshotInput
{
  return {
    documentId: DOC_UUID,
    canonicalPath: `${PROJECT}/doc.nosvg`,
    revision,
    persistedRevision,
    savedAt: SAVED_AT,
    manifest: MockDocumentStore.createManifest(),
    artwork: MOCK_ARTWORK,
    preview: null,
    references: {},
    ...overrides,
  };
}

function makeBridge()
{
  return new MockNativeBridge({ scopes: { projectRoots: [PROJECT] } });
}

describe("recovery service — crash reconstruction", () => {
  it("reconstructs the latest committed recovery revision after a crash", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge, { debounceMs: 50 });

    for (const revision of [1, 2, 3, 4]) {
      recovery.scheduleSnapshot(snapshotInput(revision, 1));
    }

    await recovery.flushSnapshot(DOC_UUID);

    const restarted = new MockNativeBridge({
      scopes: { projectRoots: [PROJECT] },
      initialRecovery: bridge.dumpRecovery(),
    });

    const scan = await RecoveryServiceFactory.create(restarted).scan();

    expect(scan.diagnostics).toEqual([]);
    expect(scan.offers).toHaveLength(1);
    expect(scan.offers[0]?.newerThanPersisted).toBe(true);
    expect(scan.offers[0]?.record.revision).toBe(4);
    expect(scan.offers[0]?.record.persistedRevision).toBe(1);
    expect(scan.offers[0]?.record.artwork).toBe(MOCK_ARTWORK);
    expect(scan.offers[0]?.record.manifest.document.name).toBe("Mock document");
  });

  it("debounce coalesces rapid edits into the latest snapshot only", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge, { debounceMs: 0 });

    recovery.scheduleSnapshot(snapshotInput(2, 1));
    recovery.scheduleSnapshot(snapshotInput(3, 1));
    recovery.scheduleSnapshot(snapshotInput(4, 1));
    await recovery.flushSnapshot(DOC_UUID);

    const scan = await recovery.scan();
    expect(scan.offers).toHaveLength(1);
    expect(scan.offers[0]?.record.revision).toBe(4);
  });

  it("an out-of-order stale schedule never regresses a newer pending snapshot", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge, { debounceMs: 0 });

    recovery.scheduleSnapshot(snapshotInput(4, 1));
    recovery.scheduleSnapshot(snapshotInput(3, 1));
    await recovery.flushSnapshot(DOC_UUID);

    const scan = await recovery.scan();
    expect(scan.offers).toHaveLength(1);
    expect(scan.offers[0]?.record.revision).toBe(4);
  });
});

describe("recovery service — save-then-restart never offers stale recovery", () => {
  it("a successful save retires the record, so a restart offers nothing", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge);

    recovery.scheduleSnapshot(snapshotInput(3, 1));
    await recovery.flushSnapshot(DOC_UUID);
    expect((await recovery.scan()).offers).toHaveLength(1);

    await recovery.retire(DOC_UUID);

    const restarted = new MockNativeBridge({
      scopes: { projectRoots: [PROJECT] },
      initialRecovery: bridge.dumpRecovery(),
    });

    const scan = await RecoveryServiceFactory.create(restarted).scan();
    expect(scan.offers).toEqual([]);
    expect(scan.staleRecords).toEqual([]);
  });

  it("a stale record with equal revisions is never offered as recovery", async () => {
    const bridge = new MockNativeBridge({
      scopes: { projectRoots: [PROJECT] },
      initialRecovery: {
        [DOC_UUID]: {
          schema: 1,
          documentId: DOC_UUID,
          canonicalPath: `${PROJECT}/doc.nosvg`,
          revision: 3,
          persistedRevision: 3,
          savedAt: SAVED_AT,
          snapshotAt: "2026-09-04T10:00:00Z",
          manifest: MockDocumentStore.createManifest(),
          artwork: MOCK_ARTWORK,
          preview: null,
          references: {},
        },
      },
    });

    const scan = await RecoveryServiceFactory.create(bridge).scan();
    expect(scan.offers).toEqual([]);
    expect(scan.staleRecords).toHaveLength(1);
  });

  it("does not recreate a record after retiring a pending snapshot", async () => {
    vi.useFakeTimers();

    try {
      const bridge = makeBridge();
      const recovery = RecoveryServiceFactory.create(bridge, { debounceMs: 100 });

      recovery.scheduleSnapshot(snapshotInput(3, 1));
      await recovery.retire(DOC_UUID);
      await vi.advanceTimersByTimeAsync(100);

      expect((await recovery.scan()).offers).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("recovery service — corruption, retention, discard", () => {
  it("a corrupted snapshot is reported as a diagnostic and never offered", async () => {
    const bridge = new MockNativeBridge({
      scopes: { projectRoots: [PROJECT] },
      recoveryDiagnostics: ["recovery record 'broken.json' was ignored: not valid JSON"],
    });

    const recovery = RecoveryServiceFactory.create(bridge);

    const scan = await recovery.scan();
    expect(scan.offers).toEqual([]);
    expect(scan.diagnostics).toEqual(["recovery record 'broken.json' was ignored: not valid JSON"]);
  });

  it("retention removes obsolete records without touching canonical documents", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge);

    bridge.putFile(
      `${PROJECT}/doc.nosvg`,
      MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest(),
        artwork: MOCK_ARTWORK,
      }),
    );

    recovery.scheduleSnapshot(snapshotInput(5, 1));
    await recovery.flushSnapshot(DOC_UUID);

    await bridge.writeRecovery({
      schema: 1,
      documentId: "obsolete-1",
      canonicalPath: `${PROJECT}/old.nosvg`,
      revision: 2,
      persistedRevision: 2,
      savedAt: SAVED_AT,
      snapshotAt: "2026-09-04T08:00:00Z",
      manifest: MockDocumentStore.createManifest(),
      artwork: MOCK_ARTWORK,
      preview: null,
      references: {},
    });

    const report = await recovery.runRetention();
    expect(report.removed).toBeGreaterThanOrEqual(1);

    const scan = await recovery.scan();
    const offered = scan.offers.map((offer) => offer.record.documentId);
    expect(offered).toContain(DOC_UUID);
    expect(offered).not.toContain("obsolete-1");
    const opened = await bridge.openDocument(`${PROJECT}/doc.nosvg`);
    expect(opened.mode).toBe("read_write");
  });

  it("user discard removes the record", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge);
    recovery.scheduleSnapshot(snapshotInput(2, 1));
    await recovery.flushSnapshot(DOC_UUID);
    expect((await recovery.scan()).offers).toHaveLength(1);

    await recovery.discard(DOC_UUID);
    expect((await recovery.scan()).offers).toHaveLength(0);
  });
});

describe("recovery service — document store sink", () => {
  it("a successful canonical save retires the recovery record end to end", async () => {
    const bridge = makeBridge();
    const recovery = RecoveryServiceFactory.create(bridge);
    const sink = DocumentRecoverySinkFactory.create(recovery);

    recovery.scheduleSnapshot(snapshotInput(2, 1));
    await recovery.flushSnapshot(DOC_UUID);

    await sink.onPersisted("session-id", { path: `${PROJECT}/doc.nosvg`, revision: 2 }, MockDocumentStore.createManifest());

    const restarted = new MockNativeBridge({
      scopes: { projectRoots: [PROJECT] },
      initialRecovery: bridge.dumpRecovery(),
    });

    const scan = await RecoveryServiceFactory.create(restarted).scan();
    expect(scan.offers).toEqual([]);
  });
});
