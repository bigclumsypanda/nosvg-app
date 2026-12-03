import { describe, expect, it } from "vitest";

import { PROJECT_OPENING_GRACE_MS } from "@/Application/Home/Config/ProjectOpeningConfig";
import { ProjectOpeningWatch } from "@/Application/Home/Models/ProjectOpeningWatch";

describe("ProjectOpeningWatch", () => {
  it("is opening while a file is read and until the editor shows it, for a bounded time", async () => {
    let now = 0;
    const watch = new ProjectOpeningWatch(() => now);
    let finish: () => void = () => undefined;
    const open = watch.track(() => new Promise<void>((resolve) => (finish = resolve)));

    expect(watch.isOpening(null, null)).toBe(true);

    finish();
    await open;

    expect(watch.isOpening("p2", "p1")).toBe(true);
    expect(watch.isOpening("p2", "p2")).toBe(false);

    now = PROJECT_OPENING_GRACE_MS;

    expect(watch.isOpening("p2", "p1")).toBe(false);
  });
});
