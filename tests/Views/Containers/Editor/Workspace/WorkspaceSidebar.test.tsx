// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";
import { WorkspaceSidebar } from "@/Views/Containers/Editor/Workspace/WorkspaceSidebar";
import type { WorkspaceSelection } from "@/Views/Models/Editor/Workspace/Interfaces/WorkspaceSelection";
import { WorkspaceSelectionModel } from "@/Views/Models/Editor/Workspace/WorkspaceSelectionModel";
import { I18nInitializer } from "@/Views/Translations";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";

function SidebarHarness({ service }: { readonly service: ReturnType<typeof ProjectFileServiceFactory.create> })
{
  const [project, setProject] = useState<ProjectFile | null>(() => service.current());

  const [selection, setSelection] = useState<WorkspaceSelection>(() => {
    const current = service.current();

    return current === null ? { activePackId: null, activeFrameId: null } : WorkspaceSelectionModel.initial(current);
  });

  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);

  if (project === null) {
    throw new Error("expected a project");
  }

  return (
    <WorkspaceSidebar
      project={project}
      projectFiles={service}
      selection={selection}
      liveFrameId={null}
      selectedLayerIds={selectedIds}
      onChanged={() => {
        const current = service.current();
        setProject(current);

        if (current !== null) {
          setSelection((previous) => WorkspaceSelectionModel.ensureValid(current, previous));
        }
      }}
      onSelectFrame={(frameId: FrameId) => {
        const current = service.current();

        if (current !== null) {
          setSelection(WorkspaceSelectionModel.forFrame(current, frameId));
        }
      }}
      onSelectPack={(packId: PackId) => {
        const current = service.current();

        if (current !== null) {
          setSelection(WorkspaceSelectionModel.forPack(current, packId));
        }
      }}
      onSelectionChange={setSelectedIds}
    />
  );
}

function packRow(packId: string): HTMLElement
{
  const row = document.querySelector(`[data-pack-row="${packId}"]`);

  if (row === null || !(row instanceof HTMLElement)) {
    throw new Error(`missing pack row ${packId}`);
  }

  return row;
}

function frameNode(frameId: string): HTMLElement
{
  const row = document.querySelector(`[data-frame-node="${frameId}"]`);

  if (row === null || !(row instanceof HTMLElement)) {
    throw new Error(`missing frame node ${frameId}`);
  }

  return row;
}

describe("WorkspaceSidebar", () => {
  it("navigates packs, manages the pack tree and confirms destructive deletes", async () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    render(<SidebarHarness service={service} />);

    expect(screen.getByTestId("packs-section")).toBeInTheDocument();
    expect(screen.getByTestId("pack-layers-tree")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add frame" }));
    await waitFor(() => expect(service.current()?.frames).toHaveLength(2));

    fireEvent.click(screen.getByRole("button", { name: "Add pack" }));
    fireEvent.change(screen.getByPlaceholderText("New pack name"), { target: { value: "Second" } });
    fireEvent.submit(screen.getByPlaceholderText("New pack name").closest("form") as HTMLFormElement);
    await waitFor(() => expect(service.current()?.packs).toHaveLength(2));

    const secondId = service.current()?.packs.find((pack) => pack.name === "Second")?.id;

    if (secondId === undefined) {
      throw new Error("expected the second pack");
    }

    fireEvent.click(within(packRow(secondId)).getByRole("button", { name: "Delete pack" }));
    expect(await screen.findByText("Delete this pack?")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByText("Delete this pack?")).toBeNull());
    expect(service.current()?.packs).toHaveLength(2);

    fireEvent.click(within(packRow(secondId)).getByRole("button", { name: "Delete pack" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(service.current()?.packs).toHaveLength(1));
  });

  it("shows a strong empty-pack state after deleting the last frame and recovers through it", async () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    render(<SidebarHarness service={service} />);

    const frameId = service.current()?.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    fireEvent.contextMenu(frameNode(frameId));
    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Delete frame", hidden: true }));

    expect(await screen.findByTestId("empty-pack-state")).toBeInTheDocument();
    expect(service.current()?.frames).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Create frame" }));
    await waitFor(() => expect(service.current()?.frames).toHaveLength(1));
    await waitFor(() => expect(screen.getByTestId("pack-layers-tree")).toBeInTheDocument());
  });

  it("duplicates a frame from its context menu next to the source", async () => {
    I18nInitializer.setup("en");
    const service = ProjectFileServiceFactory.create(new InMemoryProjectFilePort());
    service.createProject("Site");
    render(<SidebarHarness service={service} />);

    const frameId = service.current()?.frames[0]?.id;

    if (frameId === undefined) {
      throw new Error("expected one frame");
    }

    fireEvent.contextMenu(frameNode(frameId));
    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Duplicate frame", hidden: true }));

    await waitFor(() => expect(service.current()?.frames).toHaveLength(2));
    expect(service.current()?.frames.some((frame) => frame.name === "Frame 1 copy")).toBe(true);
  });
});
