import { afterEach, describe, expect, it, vi } from "vitest";

import { McpServerEditLockHold } from "@/Application/McpServer/Models/McpServerEditLockHold";
import { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";

describe("McpServerEditLockHold", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("holds the agent lock across calls in a row and lets it go once they stop", async () => {
    vi.useFakeTimers();
    const lock = new ProjectEditLock();
    const hold = new McpServerEditLockHold(lock, 10_000);

    hold.enter();
    hold.leave();
    await vi.advanceTimersByTimeAsync(9_000);
    hold.enter();
    hold.leave();
    await vi.advanceTimersByTimeAsync(9_000);

    expect(lock.state()).toMatchObject({ agent: true, locked: true });

    await vi.advanceTimersByTimeAsync(1_000);

    expect(lock.state()).toMatchObject({ agent: false, locked: false });
  });
});
