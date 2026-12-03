// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";

import type { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { PackLayersTree } from "@/Views/Containers/Editor/Layers/PackLayersTree";
import type { WorkspaceSelection } from "@/Views/Models/Editor/Workspace/Interfaces/WorkspaceSelection";
import { WorkspaceSelectionModel } from "@/Views/Models/Editor/Workspace/WorkspaceSelectionModel";
import { I18nInitializer } from "@/Views/Translations";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

function TreeHarness({ service, spies }: {
  readonly service: ReturnType<typeof ProjectFileServiceFactory.create>;
  readonly spies?: { readonly onSelectionChange?: (ids: readonly string[]) => void; readonly onImportSvg?: (frameId: FrameId) => void };
})
{
  const [project, setProject] = useState<ProjectFile>(() => {
    const current = service.current();

    if (current === null) {
      throw new Error("expected a project");
    }

    return current;
  });

  const [selection, setSelection] = useState<WorkspaceSelection>(() => WorkspaceSelectionModel.initial(project));
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);

  const refresh = (): void => {
    const current = service.current();

    if (current === null) {
      return;
    }

    setProject(current);
    setSelection((previous) => WorkspaceSelectionModel.ensureValid(current, previous));
  };

  return (
    <PackLayersTree
      activeFrameId={selection.activeFrameId}
      activePackId={selection.activePackId}
      liveFrameId={null}
      project={project}
      projectFiles={service}
      selectedIds={selectedIds}
      onChanged={refresh}
      onImportSvg={spies?.onImportSvg}
      onSelectFrame={(frameId: FrameId) => {
        const current = service.current();

        if (current !== null) {
          setSelection(WorkspaceSelectionModel.forFrame(current, frameId));
        }
      }}
      onSelectionChange={(ids) => {
        setSelectedIds(ids);
        spies?.onSelectionChange?.(ids);
      }}
    />
  );
}

function openContentProject()
{
  return openProjectWithFrame({ content: { manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK } });
}

describe("PackLayersTree", () => {
  it("renders frames as roots with their layers and reports plain layer ids", async () => {
    I18nInitializer.setup("en");
    const { service, frameId } = openContentProject();
    const onSelectionChange = vi.fn();
    render(<TreeHarness service={service} spies={{ onSelectionChange }} />);

    expect(await screen.findByText("Frame 1")).toBeInTheDocument();
    expect(await screen.findByText("Wall")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Expand Wall" }));
    expect(await screen.findByText("Door")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Door"));
    await waitFor(() => expect(onSelectionChange).toHaveBeenCalledWith(["door"]));
    expect(frameId).not.toBeNull();
  });

  it("activates the frame owning a clicked layer", async () => {
    I18nInitializer.setup("en");
    const { service } = openContentProject();
    const onSelectionChange = vi.fn();
    render(<TreeHarness service={service} spies={{ onSelectionChange }} />);

    fireEvent.click(await screen.findByRole("button", { name: "Expand Wall" }));
    await screen.findByText("Door");

    fireEvent.click(screen.getByRole("button", { name: "Add frame" }));
    await waitFor(() => expect(service.current()?.frames).toHaveLength(2));

    const secondName = service.current()?.frames.find((frame) => frame.name !== "Frame 1")?.name;

    expect(secondName).not.toBeUndefined();
    fireEvent.click(await screen.findByText(secondName as string));
    await waitFor(() => expect(onSelectionChange).toHaveBeenCalledWith([]));

    fireEvent.click(screen.getByText("Door"));
    await waitFor(() => expect(onSelectionChange).toHaveBeenCalledWith(["door"]));
    expect(service.current()?.frames).toHaveLength(2);
  });

  it("creates a frame from the tree background menu", async () => {
    I18nInitializer.setup("en");
    const { service } = openContentProject();
    render(<TreeHarness service={service} />);

    await screen.findByText("Frame 1");

    const tree = screen.getByTestId("pack-layers-tree");
    fireEvent.contextMenu(tree);
    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Add frame", hidden: true }));

    await waitFor(() => expect(service.current()?.frames).toHaveLength(2));
  });

  it("renames, duplicates and deletes a frame from its context menu", async () => {
    I18nInitializer.setup("en");
    const { service } = openContentProject();
    render(<TreeHarness service={service} />);

    await screen.findByText("Frame 1");

    const frameId = service.current()?.frames[0]?.id as string;
    const node = document.querySelector(`[data-frame-node="${frameId}"]`) as HTMLElement;
    fireEvent.contextMenu(node);

    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Duplicate frame", hidden: true }));
    await waitFor(() => expect(service.current()?.frames).toHaveLength(2));

    const copy = service.current()?.frames.find((frame) => frame.name === "Frame 1 copy");

    expect(copy).not.toBeUndefined();

    const copyNode = within(document.querySelector('[data-testid="pack-layers-tree"]') as HTMLElement);
    fireEvent.contextMenu(copyNode.getByText("Frame 1 copy"));
    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Delete frame", hidden: true }));

    await waitFor(() => expect(service.current()?.frames).toHaveLength(1));
  });

  it("toggles layer visibility from the row", async () => {
    I18nInitializer.setup("en");
    const { service } = openContentProject();
    render(<TreeHarness service={service} />);

    fireEvent.click(await screen.findByRole("button", { name: "Expand Wall" }));
    const hide = await screen.findByRole("button", { name: "Hide Door" });
    fireEvent.click(hide);

    expect(await screen.findByRole("button", { name: "Show Door" })).toBeInTheDocument();
    expect(service.current()).not.toBeNull();
  });

  it("renames a layer from its context menu", async () => {
    I18nInitializer.setup("en");
    const { service, frameId } = openContentProject();
    render(<TreeHarness service={service} />);

    fireEvent.contextMenu(await screen.findByText("Wall"));
    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Rename layer", hidden: true }));

    const input = await screen.findByRole("textbox", { name: "Rename Wall" });
    fireEvent.change(input, { target: { value: "Facade" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => expect(service.coordinator()?.adapterFor(frameId).engine.manifest.layers["wall"]?.name).toBe("Facade"));
  });

  it("offers SVG import for frames from the menu and the toolbar", async () => {
    I18nInitializer.setup("en");
    const { service, frameId } = openContentProject();
    const onImportSvg = vi.fn();
    render(<TreeHarness service={service} spies={{ onImportSvg }} />);

    fireEvent.contextMenu(await screen.findByText("Frame 1"));
    fireEvent.click(within(screen.getByTestId("layer-context-menu")).getByRole("menuitem", { name: "Import SVG or image…", hidden: true }));

    await waitFor(() => expect(onImportSvg).toHaveBeenCalledWith(frameId));

    fireEvent.click(screen.getByRole("button", { name: "Import SVG or image…" }));

    expect(onImportSvg).toHaveBeenCalledTimes(2);
  });
});
