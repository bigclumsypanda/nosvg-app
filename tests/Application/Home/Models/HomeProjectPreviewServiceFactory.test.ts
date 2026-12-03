import { describe, expect, it, vi } from "vitest";

import type { HomeDocument } from "@/Application/Home/Interfaces/HomeDocument";
import { HomeProjectPreviewServiceFactory } from "@/Application/Home/Models/HomeProjectPreviewServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PackIdFactory } from "@/Domain/Project/Models/PackIdFactory";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

function deferred<T>(): { readonly promise: Promise<T>; readonly resolve: (value: T) => void }
{
  let complete: ((value: T) => void) | null = null;

  const promise = new Promise<T>((resolve) => {
    complete = resolve;
  });

  return {
    promise,
    resolve(value)
    {
      if (complete === null) {
        throw new Error("deferred promise is not initialized");
      }

      complete(value);
    },
  };
}

describe("Home project preview service", () => {
  it("renders the first frame through the safe native renderer and caches by file fingerprint", async () => {
    const bridge = new MockNativeBridge();
    const project = ProjectFileFactory.create({ name: "Preview" });
    const path = "/projects/preview.nosvg";
    bridge.projectFiles[path] = project;
    const renderPng = vi.spyOn(bridge, "renderPng");
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeProjectPreviewServiceFactory.create(bridge, persistence.thumbnails);

    const document: HomeDocument = {
      id: project.id,
      filePath: path,
      fileName: "preview.nosvg",
      title: project.name,
      lastEditedAt: project.updatedAt,
      lastOpenedAt: project.updatedAt,
      isMissing: false,
      thumbnail: null,
    };

    const first = await service.load(document);
    const second = await service.load(document);

    expect(first).toMatchObject({ documentId: project.id, width: 512, height: 384 });
    expect(second).toMatchObject({ documentId: project.id, width: 512, height: 384 });
    expect(renderPng).toHaveBeenCalledOnce();

    expect(renderPng).toHaveBeenCalledWith(expect.objectContaining({
      sanitized: true,
      svg: project.frames[0]?.content.artwork,
      purpose: "thumbnail",
    }));

    service.dispose();
    await persistence.close();
  });

  it("does not attempt to open unavailable project files", async () => {
    const bridge = new MockNativeBridge();
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeProjectPreviewServiceFactory.create(bridge, persistence.thumbnails);

    await expect(service.load({
      id: "missing",
      filePath: "/missing.nosvg",
      isMissing: true,
    })).resolves.toBeNull();

    expect(bridge.calls).not.toContain("openProjectFile");

    service.dispose();
    await persistence.close();
  });

  it("does not fall through to a later pack when the first pack is empty", async () => {
    const bridge = new MockNativeBridge();
    const project = ProjectFileFactory.create({ name: "Empty first pack" });
    const firstPack = project.packs[0];

    if (firstPack === undefined) {
      throw new Error("project fixture has no default pack");
    }

    const path = "/projects/empty-first-pack.nosvg";

    bridge.projectFiles[path] = {
      ...project,
      packs: [
        {
          id: PackIdFactory.create(),
          name: "Empty",
          frameOrder: [],
          settings: { updatedAt: project.updatedAt },
        },
        firstPack,
      ],
    };

    const renderPng = vi.spyOn(bridge, "renderPng");
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeProjectPreviewServiceFactory.create(bridge, persistence.thumbnails);

    await expect(service.load({ id: project.id, filePath: path, isMissing: false })).resolves.toBeNull();
    expect(renderPng).not.toHaveBeenCalled();

    service.dispose();
    await persistence.close();
  });

  it("ignores an older project read that completes after a newer one", async () => {
    const bridge = new MockNativeBridge();
    const project = ProjectFileFactory.create({ name: "Concurrent preview" });
    const firstFrame = project.frames[0];

    if (firstFrame === undefined) {
      throw new Error("project fixture has no default frame");
    }

    const path = "/projects/concurrent-preview.nosvg";
    const newerArtwork = firstFrame.content.artwork.replace("</svg>", '<rect width="10" height="10"/></svg>');

    const newerProject = {
      ...project,
      frames: [{ ...firstFrame, content: { ...firstFrame.content, artwork: newerArtwork } }],
    };

    const olderOpen = {
      path,
      project,
      fingerprint: { modifiedAt: project.updatedAt, path, sha256: "older", sizeBytes: 1 },
    };

    const newerOpen = {
      path,
      project: newerProject,
      fingerprint: { modifiedAt: project.updatedAt, path, sha256: "newer", sizeBytes: 2 },
    };

    const older = deferred<typeof olderOpen>();
    vi.spyOn(bridge, "openProjectFile").mockImplementationOnce(() => older.promise).mockResolvedValueOnce(newerOpen);
    const renderPng = vi.spyOn(bridge, "renderPng");
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeProjectPreviewServiceFactory.create(bridge, persistence.thumbnails);
    const source = { id: project.id, filePath: path, isMissing: false };

    const olderLoad = service.load(source);
    const newerLoad = service.load(source);
    await expect(newerLoad).resolves.toMatchObject({ documentId: project.id });
    older.resolve(olderOpen);

    await expect(olderLoad).resolves.toBeNull();
    expect(renderPng).toHaveBeenCalledOnce();
    expect(renderPng).toHaveBeenCalledWith(expect.objectContaining({ svg: newerArtwork }));

    service.dispose();
    await persistence.close();
  });

  it("does not let an older caller abort a shared render awaited by a newer caller", async () => {
    const bridge = new MockNativeBridge();
    const project = ProjectFileFactory.create({ name: "Shared render" });
    const path = "/projects/shared-render.nosvg";
    bridge.projectFiles[path] = project;
    const renderStarted = deferred<void>();
    const renderResult = deferred<Awaited<ReturnType<MockNativeBridge["renderPng"]>>>();

    const renderPng = vi.spyOn(bridge, "renderPng").mockImplementation(() => {
      renderStarted.resolve(undefined);

      return renderResult.promise;
    });

    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const service = HomeProjectPreviewServiceFactory.create(bridge, persistence.thumbnails);
    const source = { id: project.id, filePath: path, isMissing: false };
    const olderController = new AbortController();

    const olderLoad = service.load(source, olderController.signal);
    await renderStarted.promise;
    const newerLoad = service.load(source);
    await vi.waitFor(() => expect(bridge.calls.filter((call) => call === "openProjectFile")).toHaveLength(2));
    olderController.abort();

    renderResult.resolve({
      bytes: new Uint8Array([137, 80, 78, 71]),
      width: 512,
      height: 384,
      revision: 1,
      engineCompatibilityKey: bridge.engineCompatibilityKey,
      warnings: [],
    });

    await expect(olderLoad).resolves.toBeNull();
    await expect(newerLoad).resolves.toMatchObject({ documentId: project.id });
    expect(renderPng).toHaveBeenCalledOnce();

    service.dispose();
    await persistence.close();
  });
});
