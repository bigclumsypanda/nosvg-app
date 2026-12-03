// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { useEditorWorkspaceNavigation } from "@/Views/Hooks/App/useEditorWorkspaceNavigation";

function renderNavigation()
{
  const selectPack = vi.fn();
  const selectFrame = vi.fn();
  const setSelectedLayerIds = vi.fn();
  const { result } = renderHook(() => useEditorWorkspaceNavigation({ selectPack, selectFrame, setSelectedLayerIds }));

  return { result, selectPack, selectFrame, setSelectedLayerIds };
}

describe("useEditorWorkspaceNavigation", () => {
  it("starts on the canvas with the inspector and switches workspace views", () => {
    const { result } = renderNavigation();

    expect(result.current.view).toBe("canvas");
    expect(result.current.rightPanel).toBe("inspector");

    act(() => result.current.openProjectSettings());
    expect(result.current.view).toBe("project");

    act(() => result.current.showView("settings"));
    expect(result.current.view).toBe("settings");

    act(() => result.current.showCanvas());
    expect(result.current.view).toBe("canvas");
  });

  it("opens the page the chat asks for", () => {
    const { result } = renderNavigation();

    act(() => result.current.openAgentSettings());
    expect(result.current.view).toBe("providers");

    act(() => result.current.openMcpSettings());
    expect(result.current.view).toBe("mcp");
  });

  it("keeps the workspace view while archived chats open in the right panel", () => {
    const { result } = renderNavigation();

    act(() => result.current.openProjectSettings());
    act(() => result.current.openArchivedChats());
    expect(result.current.rightPanel).toBe("archived");
    expect(result.current.view).toBe("project");

    act(() => result.current.showInspector());
    expect(result.current.rightPanel).toBe("inspector");
    expect(result.current.view).toBe("project");
  });

  it("returns to the canvas and inspector for pack, frame and layer selections", () => {
    const { result, selectPack, selectFrame, setSelectedLayerIds } = renderNavigation();

    act(() => result.current.openProjectSettings());
    act(() => result.current.selectPack("pack-1" as PackId));
    expect(result.current.view).toBe("canvas");
    expect(selectPack).toHaveBeenCalledWith("pack-1");

    act(() => result.current.openAgentSettings());
    act(() => result.current.openArchivedChats());
    act(() => result.current.selectFrame("frame-1" as FrameId));
    expect(result.current.view).toBe("canvas");
    expect(result.current.rightPanel).toBe("inspector");
    expect(selectFrame).toHaveBeenCalledWith("frame-1");

    act(() => result.current.openProjectSettings());
    act(() => result.current.setSelectedLayerIds(["layer-1"]));
    expect(result.current.view).toBe("canvas");
    expect(setSelectedLayerIds).toHaveBeenCalledWith(["layer-1"]);
  });

  it("keeps a settings page open when the layer selection is only cleared", () => {
    const { result, setSelectedLayerIds } = renderNavigation();

    act(() => result.current.openAgentSettings());
    act(() => result.current.setSelectedLayerIds([]));

    expect(result.current.view).toBe("providers");
    expect(setSelectedLayerIds).toHaveBeenCalledWith([]);
  });
});
