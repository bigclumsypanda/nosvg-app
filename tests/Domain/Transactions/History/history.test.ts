import { describe, expect, it } from "vitest";

import { BoundedHistory } from "@/Domain/Transactions/History/Models/BoundedHistory";

describe("bounded history", () => {
  it("enforces the entry-count cap, evicting the oldest first", () => {
    const history = new BoundedHistory<number>({ maxEntries: 3, maxBytes: 1_000_000 });
    history.push(1, 10);
    history.push(2, 10);
    history.push(3, 10);
    expect(history.prune()).toBe(0);

    history.push(4, 10);
    expect(history.prune()).toBe(1);
    expect(history.snapshot()).toEqual([4, 3, 2]);
    expect(history.pop()).toBe(4);
    expect(history.pop()).toBe(3);
    expect(history.pop()).toBe(2);
    expect(history.pop()).toBeUndefined();
  });

  it("enforces the byte cap, evicting the oldest first", () => {
    const history = new BoundedHistory<string>({ maxEntries: 100, maxBytes: 50 });
    history.push("a", 30);
    history.push("b", 30);
    expect(history.bytes).toBe(60);
    expect(history.prune()).toBe(1);
    expect(history.bytes).toBe(30);
    expect(history.snapshot()).toEqual(["b"]);
  });

  it("pop subtracts bytes and clear resets everything", () => {
    const history = new BoundedHistory<number>({ maxEntries: 10, maxBytes: 1_000 });
    history.push(1, 40);
    history.push(2, 60);
    expect(history.bytes).toBe(100);
    history.pop();
    expect(history.bytes).toBe(40);
    history.clear();
    expect(history.size).toBe(0);
    expect(history.bytes).toBe(0);
  });

  it("pruning never removes the only live reference (caller holds current state)", () => {
    const history = new BoundedHistory<{ value: string }>({ maxEntries: 2, maxBytes: 1_000 });
    const first = { value: "first" };
    const current = { value: "current" };
    history.push(first, 10);
    history.push(current, 10);
    history.prune();
    expect(history.prune()).toBe(0);
    expect(current.value).toBe("current");
  });
});
