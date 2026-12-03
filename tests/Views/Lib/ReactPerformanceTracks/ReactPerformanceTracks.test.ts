import { describe, expect, it } from "vitest";

import { ReactPerformanceTracks } from "@/Views/Lib/ReactPerformanceTracks/ReactPerformanceTracks";

describe("ReactPerformanceTracks", () => {
  it("hides console.timeStamp so react-dom skips its performance.measure tracks", () => {
    const target: Pick<Console, "timeStamp"> = { timeStamp: (): void => {} };

    ReactPerformanceTracks.disable(target);

    expect(typeof target.timeStamp).toBe("undefined");
  });

  it("hides a timeStamp inherited from the console prototype", () => {
    const prototype: Pick<Console, "timeStamp"> = { timeStamp: (): void => {} };
    const target = Object.create(prototype) as Pick<Console, "timeStamp">;

    ReactPerformanceTracks.disable(target);

    expect(typeof target.timeStamp).toBe("undefined");
  });
});
