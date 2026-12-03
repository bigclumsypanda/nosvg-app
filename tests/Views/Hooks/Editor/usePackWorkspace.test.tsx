// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { usePackWorkspace } from "@/Views/Hooks/Editor/usePackWorkspace";
import { WorkspaceSelectionModel } from "@/Views/Models/Editor/Workspace/WorkspaceSelectionModel";
import { I18nInitializer } from "@/Views/Translations";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

function openService()
{
  const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
  service.createProject("Site");

  return service;
}

describe("usePackWorkspace", () => {
  it("starts on the first pack and frame and keeps selection valid across commits", () => {
    I18nInitializer.setup("en");
    const service = openService();
    const { result } = renderHook(() => usePackWorkspace(service));

    expect(result.current.project?.packs).toHaveLength(1);
    expect(result.current.selection.activePackId).toBe(result.current.project?.packs[0]?.id);
    expect(result.current.selection.activeFrameId).toBe(result.current.project?.packs[0]?.frameOrder[0]);

    const packId = result.current.project?.packs[0]?.id;

    if (packId === undefined) {
      throw new Error("expected one pack");
    }

    act(() => result.current.selectPack(packId));

    expect(result.current.selection.activePackId).toBe(packId);

    act(() => result.current.selectFrame(null));

    expect(result.current.selection.activeFrameId).toBeNull();
    expect(result.current.selection.activePackId).toBe(packId);
  });

  it("maps frame selection to its owning pack", () => {
    I18nInitializer.setup("en");
    const service = openService();
    const project = service.current();

    if (project === null) {
      throw new Error("expected a project");
    }

    const frameId = project.packs[0]?.frameOrder[0];

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    expect(WorkspaceSelectionModel.forFrame(project, frameId).activePackId).toBe(project.packs[0]?.id);
  });
});
