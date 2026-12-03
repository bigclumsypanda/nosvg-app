import { describe, expect, it, vi } from "vitest";

import { ExternalOpenPathParser } from "@/Application/Documents/ExternalOpen/ExternalOpenPathParser";
import { ExternalOpenQueueFactory } from "@/Application/Documents/ExternalOpen/ExternalOpenQueueFactory";
import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";
import enHome from "@/Views/Translations/Locales/en/home.json";

function event(args: readonly string[], cwd = "/workspace"): ExternalOpenEvent
{
  return { args, cwd };
}

describe("external open argument parsing", () => {
  it("accepts absolute paths and decodes file URIs with spaces and Unicode", () => {
    expect(ExternalOpenPathParser.parse(event(["/usr/bin/nosvg", "file:///tmp/My%20%D0%A4%D0%B0%D0%B9%D0%BB.nosvg"]))).toEqual(["/tmp/My Файл.nosvg"]);
  });

  it("handles Windows paths, UNC paths, and relative paths from the native cwd", () => {
    expect(ExternalOpenPathParser.parse(event([
      "NoSVG.exe",
      "C:\\Users\\Ada\\My File.nosvg",
      "\\\\server\\share\\My File.nosvg",
      "another.nosvg",
    ], "C:\\Users\\Ada"))).toEqual([
      "C:\\Users\\Ada\\My File.nosvg",
      "\\\\server\\share\\My File.nosvg",
      "C:\\Users\\Ada\\another.nosvg",
    ]);
  });

  it("rejects switches, non-file URIs, traversal, malformed URIs, and other extensions", () => {
    expect(ExternalOpenPathParser.parse(event([
      "--debug",
      "https://example.com/evil.nosvg",
      "../outside.nosvg",
      "file:///tmp/%ZZ.nosvg",
      "/tmp/readme.txt",
    ]))).toEqual([]);
  });

  it("suppresses equivalent duplicate requests in one event", () => {
    expect(ExternalOpenPathParser.parse(event(["/tmp/icon.nosvg", "/tmp/icon.nosvg", "C:\\tmp\\icon.nosvg"]))).toEqual(["/tmp/icon.nosvg", "C:\\tmp\\icon.nosvg"]);
  });
});

describe("serialized external open queue", () => {
  it("serializes rapid opens and suppresses duplicates while an open is active", async () => {
    const resolvers: Array<(accepted: boolean) => void> = [];

    const processPath = vi.fn((path: string) =>
      new Promise<boolean>((resolve) => {
        resolvers.push((accepted) => {
          expect(path).toMatch(/\.nosvg$/);
          resolve(accepted);
        });
      })
    );

    const queue = ExternalOpenQueueFactory.create(processPath);

    queue.enqueue(event(["/tmp/one.nosvg", "/tmp/two.nosvg", "/tmp/one.nosvg"]));
    await Promise.resolve();
    expect(processPath).toHaveBeenCalledTimes(1);
    expect(processPath).toHaveBeenLastCalledWith("/tmp/one.nosvg");

    resolvers.shift()?.(true);
    await Promise.resolve();
    expect(processPath).toHaveBeenCalledTimes(2);
    expect(processPath).toHaveBeenLastCalledWith("/tmp/two.nosvg");

    queue.dispose();
    resolvers.shift()?.(true);
    await Promise.resolve();
    expect(processPath).toHaveBeenCalledTimes(2);
  });

  it("clears later requests when the dirty-document transition is canceled", async () => {
    const processPath = vi.fn().mockResolvedValue(false);
    const queue = ExternalOpenQueueFactory.create(processPath);

    queue.enqueue(event(["/tmp/one.nosvg", "/tmp/two.nosvg"]));
    await Promise.resolve();
    await Promise.resolve();

    expect(processPath).toHaveBeenCalledTimes(1);
    queue.dispose();
  });

  it("continues with later requests when one open fails", async () => {
    const processPath = vi
      .fn(() => Promise.resolve(true))
      .mockRejectedValueOnce(new Error("invalid archive"));

    const queue = ExternalOpenQueueFactory.create(processPath);

    queue.enqueue(event(["/tmp/bad.nosvg", "/tmp/good.nosvg"]));

    await vi.waitFor(() => {
      expect(processPath).toHaveBeenCalledTimes(2);
    });

    expect(processPath).toHaveBeenNthCalledWith(1, "/tmp/bad.nosvg");
    expect(processPath).toHaveBeenNthCalledWith(2, "/tmp/good.nosvg");
    queue.dispose();
  });

  it("shares the in-app open-failure string for external open errors", () => {
    expect(enHome.openFailed).toContain("{{name}}");
  });
});
