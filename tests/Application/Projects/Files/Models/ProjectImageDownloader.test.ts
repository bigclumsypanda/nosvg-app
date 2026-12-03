import { describe, expect, it } from "vitest";

import { ProjectImageDownloader } from "@/Application/Projects/Files/Models/ProjectImageDownloader";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const AVIF = new Uint8Array([0, 0, 0, 28, 0x66, 0x74, 0x79, 0x70, 0x61, 0x76, 0x69, 0x66]);
const CONVERTED = new Uint8Array([...PNG, 1]);
const UNICODE_SVG = new TextEncoder().encode('﻿<?xml version="1.0"?>\n<!-- Логотип -->\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><title>Логотип</title></svg>');
const CURRENT = { isCurrent: () => true };

function downloader(
  links: Readonly<Record<string, Uint8Array>>,
  download?: (url: string, signal: AbortSignal) => Promise<Uint8Array>,
): { readonly service: WorkspaceFileService; readonly downloads: ProjectImageDownloader }
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({ name: "Links" }));
  const service = new WorkspaceFileService({ get: () => coordinator.state, update: (next, summary, scope) => coordinator.commitMetadata(next, summary, scope) }, new MockNativeBridge());

  const downloads = new ProjectImageDownloader({
    download: download ?? ((url) => links[url] === undefined ? Promise.reject(new Error("cdn.example.com answered 404 Not Found")) : Promise.resolve(links[url])),
    service,
    transcoder: { toPng: (bytes) => bytes[4] === 0x66 ? Promise.resolve(CONVERTED) : Promise.reject(new Error("not a picture")) },
  });

  return { service, downloads };
}

describe("ProjectImageDownloader", () => {
  it("keeps a picture under the link's name with the extension its bytes call for, an SVG as SVG, other formats as PNG", async () => {
    const { service, downloads } = downloader({
      "https://cdn.example.com/out/fox.jpeg?X-Amz-Signature=abc": PNG,
      "https://cdn.example.com/out/night.avif": AVIF,
      "https://cdn.example.com/out/logo": UNICODE_SVG,
    });

    const fox = await downloads.save("https://cdn.example.com/out/fox.jpeg?X-Amz-Signature=abc", null, CURRENT);
    const night = await downloads.save("https://cdn.example.com/out/night.avif", "Night sky", CURRENT);
    const logo = await downloads.save("https://cdn.example.com/out/logo", null, CURRENT);

    expect([fox.name, fox.mediaType]).toEqual(["fox.png", "image/png"]);
    expect(night.name).toBe("Night sky.png");
    expect([logo.name, logo.mediaType]).toEqual(["logo.svg", "image/svg+xml"]);
    expect(service.list()).toHaveLength(3);
  });

  it("says why a link gave nothing to keep", async () => {
    const { downloads } = downloader({ "https://cdn.example.com/page.html": new TextEncoder().encode("<html></html>") });

    await expect(downloads.save("https://cdn.example.com/missing.png", null, CURRENT)).rejects.toThrow("answered 404 Not Found");
    await expect(downloads.save("https://cdn.example.com/page.html", null, CURRENT)).rejects.toThrow("no picture NoSVG can read");
  });

  it("stops the download when the call is stopped, and saves nothing for a call that is no longer current", async () => {
    const stop = new AbortController();

    const hanging = downloader({}, (_url, signal) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      }));

    const pending = hanging.downloads.save("https://cdn.example.com/slow.png", null, { signal: stop.signal, isCurrent: () => true });

    stop.abort();

    await expect(pending).rejects.toThrow("the call was stopped; nothing was saved");

    const moved = downloader({ "https://cdn.example.com/fox.png": PNG });

    await expect(moved.downloads.save("https://cdn.example.com/fox.png", null, { isCurrent: () => false })).rejects.toThrow("nothing was saved");
    expect(moved.service.list()).toEqual([]);
  });
});
