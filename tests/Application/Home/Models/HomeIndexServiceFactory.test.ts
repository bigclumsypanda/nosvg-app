import { describe, expect, it } from "vitest";

import { HOME_RECENT_LIMIT } from "@/Application/Home/Config/HomeIndexLimits";
import { HomeIndexServiceFactory } from "@/Application/Home/Models/HomeIndexServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

const T = (day: number): string => `2026-09-${String(day).padStart(2, "0")}T12:00:00.000Z`;

async function ready()
{
  const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
  await persistence.init();

  return persistence;
}

async function addDocument(persistence: Awaited<ReturnType<typeof ready>>, input: { id: string; path: string; name: string; title?: string })
{
  await persistence.documents.upsert({
    id: input.id,
    projectId: null,
    filePath: input.path,
    fileName: input.name,
    title: input.title,
    updatedAt: T(1),
  });
}

describe("Home index", () => {
  it("keeps recents ordered by edit activity and bounded by the Home limit", async () => {
    const persistence = await ready();
    const total = HOME_RECENT_LIMIT + 2;
    const at = (minute: number): string => new Date(Date.UTC(2026, 8, 1, 12, minute)).toISOString();

    for (let index = 1; index <= total; index += 1) {
      await addDocument(persistence, {
        id: `doc-${index}`,
        path: `/docs/doc-${index}.nosvg`,
        name: `doc-${index}.nosvg`,
      });

      await persistence.recents.recordEdit(`doc-${index}`, at(index));
    }

    const home = HomeIndexServiceFactory.create(persistence);
    const newestFirst = Array.from({ length: HOME_RECENT_LIMIT }, (_, offset) => `doc-${total - offset}`);
    const snapshot = await home.refresh();

    expect(snapshot.recents.map((document) => document.id)).toEqual(newestFirst);

    await persistence.thumbnails.upsert({
      documentId: "doc-1",
      cacheKey: "thumb-1",
      width: 64,
      height: 64,
      updatedAt: at(total + 1),
    });

    await persistence.thumbnails.invalidate("doc-1");
    const afterThumbnail = await home.refresh();

    expect(afterThumbnail.recents.map((document) => document.id)).toEqual(newestFirst);

    home.dispose();
  });

  it("searches the indexed filename/title case-insensitively and keeps duplicate context", async () => {
    const persistence = await ready();

    await addDocument(persistence, {
      id: "a",
      path: "/projects/a/logo.nosvg",
      name: "logo.nosvg",
      title: "Домик",
    });

    await addDocument(persistence, {
      id: "b",
      path: "/projects/b/LOGO.NOSVG",
      name: "LOGO.NOSVG",
      title: "Другой",
    });

    const home = HomeIndexServiceFactory.create(persistence);
    const results = await home.search("  LOGO  ");

    expect(results.map((document) => document.id)).toEqual(["a", "b"]);
    expect(results.map((document) => document.fileName)).toEqual(["logo.nosvg", "LOGO.NOSVG"]);
    home.dispose();
  });

  it("shows missing recents separately and removes only the recent index row", async () => {
    const persistence = await ready();

    await addDocument(persistence, {
      id: "missing",
      path: "/moved/icon.nosvg",
      name: "icon.nosvg",
    });

    await persistence.recents.recordEdit("missing", T(2));
    await persistence.documents.markMissing("missing", T(3));

    const home = HomeIndexServiceFactory.create(persistence);
    const missing = await home.refresh();
    expect(missing.recents).toHaveLength(0);
    expect(missing.unavailableRecents.map((document) => document.id)).toEqual(["missing"]);

    await home.removeFromRecents("missing");
    const removed = await home.refresh();
    expect(removed.unavailableRecents).toHaveLength(0);
    expect(await persistence.documents.get("missing")).not.toBeNull();
    home.dispose();
  });

  it("removes a recent whose file vanished from every list on reconcile", async () => {
    const persistence = await ready();

    await addDocument(persistence, {
      id: "present",
      path: "/docs/present.nosvg",
      name: "present.nosvg",
    });

    await addDocument(persistence, { id: "gone", path: "/docs/gone.nosvg", name: "gone.nosvg" });
    await persistence.recents.recordEdit("present", T(2));
    await persistence.recents.recordEdit("gone", T(1));

    const home = HomeIndexServiceFactory.create(persistence, {
      probeDocument: (path) => Promise.resolve(path !== "/docs/gone.nosvg"),
    });

    const snapshot = await home.reconcile();

    expect(snapshot.recents.map((document) => document.id)).toEqual(["present"]);
    expect(snapshot.unavailableRecents).toHaveLength(0);
    expect(await persistence.recents.get("gone")).toBeNull();
    expect((await persistence.documents.get("gone"))?.isMissing).toBe(true);
    home.dispose();
  });

  it("clears a stale unavailable recent whose file is still gone", async () => {
    const persistence = await ready();
    await addDocument(persistence, { id: "stale", path: "/docs/stale.nosvg", name: "stale.nosvg" });
    await persistence.recents.recordEdit("stale", T(1));
    await persistence.documents.markMissing("stale", T(2));

    const home = HomeIndexServiceFactory.create(persistence, {
      probeDocument: () => Promise.resolve(false),
    });

    const snapshot = await home.reconcile();

    expect(snapshot.recents).toHaveLength(0);
    expect(snapshot.unavailableRecents).toHaveLength(0);
    expect(await persistence.recents.get("stale")).toBeNull();
    home.dispose();
  });

  it("restores an unavailable recent whose file is back on disk", async () => {
    const persistence = await ready();
    await addDocument(persistence, { id: "back", path: "/docs/back.nosvg", name: "back.nosvg" });
    await persistence.recents.recordEdit("back", T(1));
    await persistence.documents.markMissing("back", T(2));

    const home = HomeIndexServiceFactory.create(persistence, {
      probeDocument: () => Promise.resolve(true),
    });

    const snapshot = await home.reconcile();

    expect(snapshot.unavailableRecents).toHaveLength(0);
    expect(snapshot.recents.map((document) => document.id)).toEqual(["back"]);
    home.dispose();
  });

  it("only issues filesystem probes from reconcile, never a plain refresh", async () => {
    const persistence = await ready();
    await addDocument(persistence, { id: "gone", path: "/docs/gone.nosvg", name: "gone.nosvg" });
    await persistence.recents.recordEdit("gone", T(1));
    let probes = 0;

    const home = HomeIndexServiceFactory.create(persistence, {
      probeDocument: () => {
        probes += 1;

        return Promise.resolve(false);
      },
    });

    expect((await home.refresh()).recents).toHaveLength(1);
    expect(probes).toBe(0);

    await home.reconcile();
    expect(probes).toBeGreaterThan(0);
    home.dispose();
  });

  it("refreshes reactively after a file is indexed", async () => {
    const persistence = await ready();
    const home = HomeIndexServiceFactory.create(persistence);
    await home.refresh();

    await addDocument(persistence, {
      id: "new-file",
      path: "/docs/new.nosvg",
      name: "new.nosvg",
    });

    await persistence.recents.recordOpen("new-file", T(1));

    for (let attempt = 0; attempt < 20 && home.snapshot.recents.length === 0; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    expect(home.snapshot.recents.map((document) => document.id)).toEqual(["new-file"]);
    home.dispose();
  });

  it("moves a document reactively after a successful edit event", async () => {
    const persistence = await ready();

    await addDocument(persistence, {
      id: "edited",
      path: "/docs/edited.nosvg",
      name: "edited.nosvg",
    });

    await persistence.recents.recordOpen("edited", T(1));
    const home = HomeIndexServiceFactory.create(persistence);
    await home.refresh();

    await home.documentIndexSink.onEdited?.("edited" as DocumentId, T(9));

    for (
      let attempt = 0;
      attempt < 20 && home.snapshot.recents[0]?.lastEditedAt !== T(9);
      attempt += 1
    ) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    expect(home.snapshot.recents[0]?.lastEditedAt).toBe(T(9));
    home.dispose();
  });

  it("reindexes the search haystack when a document path is relinked", async () => {
    const persistence = await ready();

    await addDocument(persistence, {
      id: "renamed",
      path: "/docs/old-name.nosvg",
      name: "old-name.nosvg",
      title: "Icon",
    });

    const home = HomeIndexServiceFactory.create(persistence);
    expect(await home.search("old-name")).toHaveLength(1);

    await persistence.documents.relinkPath("renamed", "/docs/new-name.nosvg", "new-name.nosvg", T(2));

    expect(await home.search("old-name")).toHaveLength(0);
    expect((await home.search("new-name")).map((document) => document.id)).toEqual(["renamed"]);
    home.dispose();
  });
});
