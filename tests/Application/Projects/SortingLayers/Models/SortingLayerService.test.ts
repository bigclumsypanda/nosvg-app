import { describe, expect, it } from "vitest";

import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { SortingLayerError } from "@/Application/Projects/SortingLayers/Models/SortingLayerError";
import { SortingLayerService } from "@/Application/Projects/SortingLayers/Models/SortingLayerService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";

function open(): ProjectTransactionCoordinator
{
  return new ProjectTransactionCoordinator(ProjectFileFactory.create({}));
}

function ids(coordinator: ProjectTransactionCoordinator): string[]
{
  return coordinator.state.sortingLayers.map((layer) => layer.id);
}

function withLayerSorting(project: ProjectFile, sortingLayer: string): ProjectFile
{
  const frame = project.frames[0];

  if (frame === undefined) {
    throw new Error("expected one frame");
  }

  const manifest = { ...frame.content.manifest, layers: { ...frame.content.manifest.layers, base: { name: "Base", sortingLayer } } };

  return { ...project, frames: [{ ...frame, content: { ...frame.content, manifest } }] };
}

describe("SortingLayerService", () => {
  it("starts every new project with Default only", () => {
    expect(ids(open())).toEqual(["default"]);
  });

  it("adds sorting layers at the front with slug ids minted from the name", () => {
    const coordinator = open();

    SortingLayerService.add(coordinator, "Hair back");
    SortingLayerService.add(coordinator, "Передний план");

    expect(ids(coordinator)).toEqual(["default", "hair-back", "peredniy-plan"]);
    expect(coordinator.canUndo).toBe(true);
  });

  it("moves, renames and undoes as project commits", () => {
    const coordinator = open();
    SortingLayerService.add(coordinator, "Back");

    SortingLayerService.move(coordinator, "back", 0);
    SortingLayerService.rename(coordinator, "back", "Far back");

    expect(coordinator.state.sortingLayers).toEqual([{ id: "back", name: "Far back" }, { id: "default", name: "Default" }]);

    coordinator.undo();
    expect(coordinator.state.sortingLayers[0]?.name).toBe("Back");
  });

  it("keeps Default in place: it cannot be renamed or removed", () => {
    const coordinator = open();

    SortingLayerService.rename(coordinator, "default", "Main");
    expect(coordinator.state.sortingLayers[0]?.name).toBe("Default");
    expect(() => SortingLayerService.remove(coordinator, "default")).toThrow(SortingLayerError);
  });

  it("rejects duplicate names ignoring case", () => {
    const coordinator = open();
    SortingLayerService.add(coordinator, "Front");

    expect(() => SortingLayerService.add(coordinator, "front")).toThrow(/used twice/);
  });

  it("clears a removed sorting layer from every layer that named it", () => {
    const coordinator = new ProjectTransactionCoordinator(withLayerSorting(ProjectFileFactory.create({}), "front"));
    SortingLayerService.replace(coordinator, [{ id: "default", name: "Default" }, { name: "Front" }]);

    expect(SortingLayerService.usage(coordinator.state).get("front")).toBe(1);

    SortingLayerService.remove(coordinator, "front");

    expect(coordinator.state.frames[0]?.content.manifest.layers["base"]?.sortingLayer).toBeUndefined();
    expect(SortingLayerService.usage(coordinator.state).size).toBe(0);
  });

  it("rejects an unknown id instead of inventing a layer", () => {
    const coordinator = open();

    expect(() => SortingLayerService.replace(coordinator, [{ id: "default", name: "Default" }, { id: "ghost", name: "Ghost" }])).toThrow(/does not exist/);
  });
});
