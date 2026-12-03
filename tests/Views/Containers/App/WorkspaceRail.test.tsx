// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WorkspaceRail } from "@/Views/Containers/App/WorkspaceRail";
import type { AgentSetupStatus } from "@/Views/Models/App/Interfaces/AgentSetupStatus";
import type { EditorWorkspaceView } from "@/Views/Models/Editor/Layout/Types/EditorWorkspaceView";
import type { EditorWorkspaceSlot } from "@/Views/Models/Editor/Workspace/Interfaces/EditorWorkspaceSlot";
import { I18nInitializer } from "@/Views/Translations";

const STATUS: AgentSetupStatus = {
  readyProviders: 0,
  models: 0,
  defaultModel: null,
  skills: 0,
  servers: 0,
  serversOnByDefault: 0,
  mcpModeRunning: true,
  mcpModePort: 7430,
};

function renderWorkspace(view: EditorWorkspaceView, project: string | null = "project page")
{
  I18nInitializer.setup("en");
  const onViewChange = vi.fn();
  const onCompactChange = vi.fn();

  const workspace: EditorWorkspaceSlot = {
    view,
    onViewChange,
    status: STATUS,
    rail: { compact: false, onCompactChange },
    pages: {
      files: project === null ? null : <div data-testid="files-page">files</div>,
      project: project === null ? null : <div data-testid="project-page">{project}</div>,
      agent: <div data-testid="agent-page">agent</div>,
      providers: <div data-testid="providers-page">providers</div>,
      mcp: <div data-testid="mcp-page">mcp</div>,
      settings: <div data-testid="settings-page">settings</div>,
      about: <div data-testid="about-page">about</div>,
    },
  };

  render(
    <WorkspaceRail workspace={workspace}>
      <div data-testid="canvas">canvas</div>
    </WorkspaceRail>,
  );

  return { onViewChange, onCompactChange };
}

describe("WorkspaceRail", () => {
  it("shows the editor beside the project's rail, with the AI setup's badges", () => {
    renderWorkspace("canvas");

    expect(screen.getByRole("navigation", { name: "Workspace" })).toBeInTheDocument();
    expect(screen.getAllByRole("tab").map((tab) => tab.getAttribute("aria-label"))).toEqual(["Canvas", "Project", "Files", "Agent", "Providers", "MCP server", "Settings", "About"]);
    expect(screen.getByTestId("workspace-tab-canvas")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("workspace-tab-providers").querySelector(".bg-warning")).not.toBeNull();
    expect(screen.getByTestId("workspace-tab-mcp").querySelector(".bg-success")).not.toBeNull();
    expect(screen.getByTestId("canvas")).toBeVisible();
    expect(screen.queryByTestId("settings-page")).not.toBeInTheDocument();
  });

  it("captions every icon and folds to icons only from the switch at its foot", () => {
    const { onCompactChange } = renderWorkspace("canvas");

    expect(screen.getByTestId("workspace-tab-files")).toHaveTextContent("Files");
    fireEvent.click(screen.getByRole("button", { name: "Hide labels" }));

    expect(onCompactChange).toHaveBeenCalledWith(true);
  });

  it("keeps the editor mounted but inert while a page covers the window", () => {
    renderWorkspace("settings");

    expect(screen.getByTestId("settings-page")).toBeInTheDocument();
    expect(screen.getByTestId("canvas")).toBeInTheDocument();
    expect(screen.getByTestId("canvas").closest("[inert]")).not.toBeNull();
  });

  it("reports rail switches", () => {
    const { onViewChange } = renderWorkspace("canvas");

    fireEvent.mouseDown(screen.getByTestId("workspace-tab-project"), { button: 0 });

    expect(onViewChange).toHaveBeenCalledWith("project");
  });

  it("disables the project item and falls back to the canvas without project settings", () => {
    renderWorkspace("project", null);

    expect(screen.getByTestId("workspace-tab-project")).toBeDisabled();
    expect(screen.getByTestId("workspace-tab-canvas")).toHaveAttribute("aria-selected", "true");
    expect(screen.getByTestId("canvas").closest("[inert]")).toBeNull();
  });
});
