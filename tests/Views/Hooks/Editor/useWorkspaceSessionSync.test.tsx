// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { usePackWorkspace } from "@/Views/Hooks/Editor/usePackWorkspace";
import { useWorkspaceSessionSync } from "@/Views/Hooks/Editor/useWorkspaceSessionSync";
import { I18nInitializer } from "@/Views/Translations";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

function harness()
{
  const port = new InMemoryProjectFilePort();
  const projectFiles = ProjectFileServiceFactory.create(port);
  projectFiles.createProject("Site");

  const homeService = {
    projectFiles,
    index: { documentIndexSink: {} },
  } as unknown as HomeService;

  const sessionRef: { readonly current: EditorSession | null } = { current: null };
  const mutableRef = sessionRef as { current: EditorSession | null };

  const switchWorkspaceSession = vi.fn((session: EditorSession | null) => {
    mutableRef.current?.dispose();
    mutableRef.current = session;
  });

  return { port, projectFiles, homeService, sessionRef: mutableRef, switchWorkspaceSession };
}

describe("useWorkspaceSessionSync", () => {
  it("creates a live session for the active frame and clears it for an empty pack", () => {
    I18nInitializer.setup("en");
    const fixture = harness();

    const view = renderHook(() => {
      const workspace = usePackWorkspace(fixture.projectFiles);

      useWorkspaceSessionSync({
        activeSection: "editor",
        workspace,
        editorSessionRef: fixture.sessionRef,
        switchWorkspaceSession: fixture.switchWorkspaceSession,
        homeService: fixture.homeService,
        bridge: fixture.port,
      });

      return workspace;
    });

    expect(fixture.switchWorkspaceSession).toHaveBeenCalledTimes(1);
    const created = fixture.switchWorkspaceSession.mock.calls[0]?.[0] as EditorSession | null;

    if (created === null || created === undefined) {
      throw new Error("expected a frame session");
    }

    const frameId = view.result.current.selection.activeFrameId;

    if (frameId === null) {
      throw new Error("expected an active frame");
    }

    expect(created.documentId).toBe(frameId);

    view.rerender();

    act(() => {
      const coordinator = fixture.projectFiles.coordinator();

      if (coordinator === null) {
        throw new Error("expected a coordinator");
      }

      FrameCrudService.deleteFrame(coordinator, frameId);
      view.result.current.refresh();
    });

    expect(fixture.switchWorkspaceSession).toHaveBeenLastCalledWith(null);
    expect(view.result.current.selection.activeFrameId).toBeNull();
  });

  it("does nothing outside the editor section", () => {
    I18nInitializer.setup("en");
    const fixture = harness();

    const view = renderHook(() => {
      const workspace = usePackWorkspace(fixture.projectFiles);

      useWorkspaceSessionSync({
        activeSection: "home",
        workspace,
        editorSessionRef: fixture.sessionRef,
        switchWorkspaceSession: fixture.switchWorkspaceSession,
        homeService: fixture.homeService,
        bridge: fixture.port,
      });

      return workspace;
    });

    view.rerender();

    expect(fixture.switchWorkspaceSession).not.toHaveBeenCalled();
  });
});
