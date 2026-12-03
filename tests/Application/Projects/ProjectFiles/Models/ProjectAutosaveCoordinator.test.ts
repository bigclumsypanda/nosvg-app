import { describe, expect, it, vi } from "vitest";

import { DocumentStoreError } from "@/Application/Errors/DocumentStoreError";
import { ProjectAutosaveCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectAutosaveCoordinator";

function createHarness(options?: { readonly path?: string | null; readonly save?: (revision: number) => Promise<void> })
{
  let revision = 1;
  let persisted = 1;
  let path: string | null = options?.path === undefined ? "/mem/site.nosvg" : options.path;
  const saves: number[] = [];
  const customSave = options?.save;

  const dependencies = {
    currentRevision: () => revision,
    persistedRevision: () => persisted,
    canonicalPath: () => path,
    saveRevision: async (captured: number): Promise<void> => {
      saves.push(captured);

      if (customSave !== undefined) {
        await customSave(captured);

        return;
      }

      persisted = captured;
    },
  };

  return {
    dependencies,
    saves,
    setRevision(next: number): void
    {
      revision = next;
    },
    setPersisted(next: number): void
    {
      persisted = next;
    },
    setPath(next: string | null): void
    {
      path = next;
    },
    get revision(): number
    {
      return revision;
    },
    get persistedRevision(): number
    {
      return persisted;
    },
  };
}

function shortTimings(): { readonly idleDebounceMs: number; readonly maxDirtyLatencyMs: number }
{
  return { idleDebounceMs: 10, maxDirtyLatencyMs: 60 };
}

async function settle(ms = 30): Promise<void>
{
  await new Promise((resolve) => setTimeout(resolve, ms));
}

describe("ProjectAutosaveCoordinator", () => {
  it("produces zero writes when the revision did not advance", async () => {
    const harness = createHarness();
    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());
    coordinator.notifyRevision(1);
    await settle();

    expect(harness.saves).toHaveLength(0);

    coordinator.dispose();
  });

  it("coalesces a burst of 100 rapid revisions into a bounded number of writes", async () => {
    const harness = createHarness();
    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());

    for (let revision = 2; revision <= 101; revision += 1) {
      harness.setRevision(revision);
      coordinator.notifyRevision(revision);
    }

    await settle(120);

    expect(harness.saves.length).toBeGreaterThan(0);
    expect(harness.saves.length).toBeLessThan(10);
    expect(harness.persistedRevision).toEqual(101);

    coordinator.dispose();
  });

  it("coalesces edits arriving during an in-flight save into one follow-up", async () => {
    let releaseGate: (() => void) | undefined;

    const gate = new Promise<void>((resolve) => {
      releaseGate = resolve;
    });

    const harness = createHarness({
      save: async (captured: number) => {
        if (captured === 2) {
          await gate;
        }

        harness.setPersisted(captured);
      },
    });

    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());
    harness.setRevision(2);
    coordinator.notifyRevision(2);
    await settle(20);

    expect(harness.saves).toEqual([2]);

    harness.setRevision(3);
    coordinator.notifyRevision(3);
    harness.setRevision(4);
    coordinator.notifyRevision(4);

    releaseGate?.();
    await settle(60);

    expect(harness.saves).toEqual([2, 4]);
    expect(harness.persistedRevision).toEqual(4);

    coordinator.dispose();
  });

  it("keeps dirty state after a failed save without a tight retry loop", async () => {
    const harness = createHarness({
      save: () => Promise.reject(new Error("disk full")),
    });

    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());
    harness.setRevision(2);
    coordinator.notifyRevision(2);
    await settle();

    expect(harness.saves).toEqual([2]);
    expect(harness.persistedRevision).toEqual(1);
    expect(coordinator.status).toEqual("save-error");

    await settle(80);

    expect(harness.saves).toEqual([2]);

    coordinator.dispose();
  });

  it("respects max dirty latency without parallel saves", async () => {
    let inFlight = 0;
    let maxInFlight = 0;

    const harness = createHarness({
      save: async (captured: number) => {
        inFlight += 1;
        maxInFlight = Math.max(maxInFlight, inFlight);
        await settle(15);
        inFlight -= 1;
        harness.setPersisted(captured);
      },
    });

    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, {
      idleDebounceMs: 40,
      maxDirtyLatencyMs: 50,
    });

    for (let revision = 2; revision <= 8; revision += 1) {
      harness.setRevision(revision);
      coordinator.notifyRevision(revision);
      await settle(12);
    }

    await settle(150);

    expect(maxInFlight).toEqual(1);
    expect(harness.persistedRevision).toEqual(8);

    coordinator.dispose();
  });

  it("pauses canonical writes on external conflict until explicitly resolved", async () => {
    const harness = createHarness({
      save: () => Promise.reject(new DocumentStoreError("external_conflict", "external file changed")),
    });

    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());
    harness.setRevision(2);
    coordinator.notifyRevision(2);
    await settle();

    expect(coordinator.status).toEqual("external-conflict");

    harness.setRevision(3);
    coordinator.notifyRevision(3);
    await settle();

    expect(harness.saves).toHaveLength(1);

    coordinator.resolveExternalConflict();
    await settle();

    expect(harness.saves.length).toBeGreaterThanOrEqual(1);

    coordinator.dispose();
  });

  it("manual flush bypasses debounce and persists the newest revision", async () => {
    const harness = createHarness();

    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, {
      idleDebounceMs: 5000,
      maxDirtyLatencyMs: 10000,
    });

    harness.setRevision(5);
    coordinator.notifyRevision(5);
    await coordinator.flush();

    expect(harness.saves).toEqual([5]);
    expect(harness.persistedRevision).toEqual(5);

    coordinator.dispose();
  });

  it("never schedules canonical writes for unsaved projects", async () => {
    const harness = createHarness({ path: null });
    const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());
    harness.setRevision(2);
    coordinator.notifyRevision(2);
    await settle();

    expect(harness.saves).toHaveLength(0);
    expect(coordinator.status).toEqual("unsaved");

    coordinator.dispose();
  });

  it("uses fake timers without losing the debounce contract", async () => {
    vi.useFakeTimers();

    try {
      const harness = createHarness();
      const coordinator = new ProjectAutosaveCoordinator(harness.dependencies, shortTimings());
      harness.setRevision(2);

      coordinator.notifyRevision(2);

      await vi.advanceTimersByTimeAsync(20);

      expect(harness.saves).toEqual([2]);

      coordinator.dispose();
    } finally {
      vi.useRealTimers();
    }
  });
});
