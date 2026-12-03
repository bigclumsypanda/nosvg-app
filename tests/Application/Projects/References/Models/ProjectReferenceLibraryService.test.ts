import { beforeEach, describe, expect, it } from "vitest";

import { PROJECT_REFERENCE_LIMITS } from "@/Application/Projects/References/Config/ProjectReferenceLimits";
import { ProjectReferenceError } from "@/Application/Projects/References/Errors/ProjectReferenceError";
import { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";

import { MemoryProjectAccessor } from "@test/Fakes/MemoryProjectAccessor";
import { pngImage } from "@test/Fakes/ReferenceImageFixtures";

function issueCodes(action: () => unknown): readonly string[]
{
  try {
    action();
  } catch (error) {
    if (error instanceof ProjectReferenceError) {
      return error.issues.map((issue) => issue.code);
    }

    throw error;
  }

  return [];
}

describe("ProjectReferenceLibraryService", () => {
  let accessor: MemoryProjectAccessor;
  let service: ProjectReferenceLibraryService;
  let nextId = 0;

  beforeEach(() => {
    accessor = new MemoryProjectAccessor();
    nextId = 0;

    service = new ProjectReferenceLibraryService(accessor, {
      now: () => "2026-09-17T00:00:00.000Z",
      newId: () => `ref-${++nextId}`,
    });
  });

  it("starts disabled and empty, and toggles through project transactions", () => {
    expect(service.state()).toEqual({ enabled: false, items: [], totalBytes: 0 });

    service.setEnabled(true);

    expect(service.isEnabled()).toBe(true);
    expect(accessor.commits).toEqual(["Enable references"]);
  });

  it("creates, edits and deletes references with normalized names", () => {
    const created = service.create({ name: "  Cat   style ", description: " Warm palette ", image: pngImage() });

    expect(created).toMatchObject({ id: "ref-1", name: "Cat style", description: "Warm palette", byteSize: 12, position: 0 });

    const renamed = service.update("ref-1", { name: "Cat", description: "", image: null });

    expect(renamed.name).toBe("Cat");
    expect(service.image("ref-1")?.bytes).toEqual(pngImage().bytes);

    service.update("ref-1", { name: "Cat", description: "", image: pngImage(10) });
    expect(service.state().totalBytes).toBe(18);

    service.remove("ref-1");
    expect(service.state().items).toEqual([]);
    expect(accessor.commits).toEqual(["Add reference", "Edit reference", "Edit reference", "Delete reference"]);
  });

  it("rejects missing, duplicate and oversized input without touching the project", () => {
    service.create({ name: "Cat", description: "", image: pngImage() });
    const before = accessor.project;

    expect(issueCodes(() => service.create({ name: " ", description: "", image: null }))).toEqual(["name_required", "image_required"]);
    expect(issueCodes(() => service.create({ name: "cat", description: "", image: pngImage() }))).toEqual(["name_duplicate"]);
    expect(issueCodes(() => service.create({ name: "Dog", description: "x".repeat(PROJECT_REFERENCE_LIMITS.maxDescriptionLength + 1), image: pngImage() }))).toEqual(["description_too_long"]);
    expect(issueCodes(() => service.create({ name: "Dog", description: "", image: { ...pngImage(), mediaType: "image/jpeg" } }))).toEqual(["image_format"]);
    expect(issueCodes(() => service.create({ name: "Dog", description: "", image: pngImage(4, { width: 0, height: 10 }) }))).toEqual(["image_dimensions"]);
    expect(accessor.project).toBe(before);
  });

  it("allows keeping the same name while editing", () => {
    service.create({ name: "Cat", description: "", image: pngImage() });

    expect(service.validate({ name: "cat", description: "new", image: null }, "ref-1")).toEqual([]);
  });

  it("enforces the reference count limit", () => {
    for (let index = 0; index < PROJECT_REFERENCE_LIMITS.maxCount; index += 1) {
      service.create({ name: `Ref ${index}`, description: "", image: pngImage() });
    }

    expect(issueCodes(() => service.create({ name: "One more", description: "", image: pngImage() }))).toEqual(["library_full"]);
  });

  it("searches by words in the name first, then the description, with paging", () => {
    service.create({ name: "Owl", description: "Brown bird with big eyes", image: pngImage() });
    service.create({ name: "Cat eyes", description: "Green", image: pngImage() });
    service.create({ name: "Palette", description: "Warm colors", image: pngImage() });

    expect(service.search({ query: "eyes" }).items.map((item) => item.name)).toEqual(["Cat eyes", "Owl"]);
    expect(service.search({ query: "brown EYES" }).items.map((item) => item.name)).toEqual(["Owl"]);
    expect(service.search({ query: "missing" }).total).toBe(0);

    const firstPage = service.search({ limit: 2 });

    expect(firstPage).toMatchObject({ total: 3, offset: 0, nextOffset: 2 });
    expect(service.search({ offset: 2, limit: 2 })).toMatchObject({ nextOffset: null, items: [{ name: "Palette" }] });
  });

  it("finds a reference by name regardless of case and spacing", () => {
    service.create({ name: "Cat style", description: "", image: pngImage() });

    expect(service.findByName("  CAT   style")?.summary.id).toBe("ref-1");
    expect(service.findByName("dog")).toBeNull();
  });

  it("reorders references and keeps positions contiguous", () => {
    for (const name of ["A", "B", "C"]) {
      service.create({ name, description: "", image: pngImage() });
    }

    service.move("ref-3", "up");
    service.move("ref-1", "up");
    service.move("ref-2", "down");

    expect(service.state().items.map((item) => [item.name, item.position])).toEqual([["A", 0], ["C", 1], ["B", 2]]);
    expect(accessor.commits.filter((summary) => summary === "Reorder references")).toHaveLength(1);

    service.move("ref-1", "down");
    expect(service.search({}).items.map((item) => item.name)).toEqual(["C", "A", "B"]);
  });
});
