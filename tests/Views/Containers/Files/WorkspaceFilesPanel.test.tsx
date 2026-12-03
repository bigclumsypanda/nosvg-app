// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { useSyncExternalStore } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_FILES_PAGE_PREFERENCE } from "@/Application/Preferences/Config/FilesPagePreferenceConfig";
import { WorkspaceFileRemovalUndo } from "@/Application/Projects/Files/Models/WorkspaceFileRemovalUndo";
import { WorkspaceFileService } from "@/Application/Projects/Files/Models/WorkspaceFileService";
import type { ProjectFileAccessor } from "@/Application/Projects/ProjectFiles/Interfaces/ProjectFileAccessor";
import { ProjectTransactionCoordinator } from "@/Application/Projects/ProjectFiles/Models/ProjectTransactionCoordinator";
import { ProjectFileFactory } from "@/Domain/Project/Models/ProjectFileFactory";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";
import { WorkspaceFilesPanel } from "@/Views/Containers/Files/WorkspaceFilesPanel";
import { WorkspaceFileThumbnailCache } from "@/Views/Models/Files/WorkspaceFileThumbnailCache";
import { I18nInitializer } from "@/Views/Translations";

import { renderWithNotifications } from "@test/render-with-notifications";

function setup(): { readonly coordinator: ProjectTransactionCoordinator; readonly bridge: MockNativeBridge; readonly missing: Set<string> }
{
  const coordinator = new ProjectTransactionCoordinator(ProjectFileFactory.create({ name: "Files" }));
  const bridge = new MockNativeBridge();

  const accessor: ProjectFileAccessor = {
    get: () => coordinator.state,
    update: (next, summary, scope) => {
      coordinator.commitMetadata(next, summary, scope);
    },
  };

  const missing = new Set(["lost.md"]);
  const thumbnails = new WorkspaceFileThumbnailCache((file) => missing.has(file.name) ? Promise.reject(new Error("missing")) : Promise.resolve(null));
  const service = new WorkspaceFileService(accessor, bridge, (sha256s) => thumbnails.restored(sha256s));

  function Harness()
  {
    const files = useSyncExternalStore((listener) => coordinator.subscribe(listener), () => coordinator.state.files);

    return (
      <WorkspaceFilesPanel
        canPlace
        files={files}
        read={() => Promise.reject(new Error("no preview"))}
        service={service}
        thumbnails={thumbnails}
        onMention={() => undefined}
        onPlace={() => undefined}
        bindUndo={(removed) => WorkspaceFileRemovalUndo.bind(() => coordinator, service, removed)}
        preference={DEFAULT_FILES_PAGE_PREFERENCE}
        onPreferenceChange={() => undefined}
      />
    );
  }

  renderWithNotifications(<Harness />);

  return { coordinator, bridge, missing };
}

function pasted(names: readonly string[]): { readonly clipboardData: { readonly types: readonly string[]; readonly files: readonly File[] } }
{
  const files = names.map((name) => {
    const file = new File(["# notes"], name, { type: "text/plain" });
    Object.defineProperty(file, "arrayBuffer", { value: () => Promise.resolve(new TextEncoder().encode(`# ${name}`).buffer) });

    return file;
  });

  return { clipboardData: { types: ["Files"], files } };
}

function tile(coordinator: ProjectTransactionCoordinator, name: string): HTMLElement
{
  const id = coordinator.state.files.find((file) => file.name === name)?.id ?? "none";

  return screen.getByTestId(`workspace-file-${id}`);
}

describe("WorkspaceFilesPanel", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("takes pasted files into the project as one Undo step and says which ones it refused", async () => {
    const { coordinator } = setup();
    const revision = coordinator.revision;

    fireEvent.paste(screen.getByTestId("workspace-files"), pasted(["brief.md", "tool.exe"]));

    await waitFor(() => expect(tile(coordinator, "brief.md")).toBeInTheDocument());
    expect(coordinator.revision).toBe(revision + 1);
    expect(await screen.findByText(/Not added/u)).toBeInTheDocument();
  });

  it("deletes a Shift-selected run of files with the keyboard as one Undo step, and marks files missing here", async () => {
    const { coordinator } = setup();

    fireEvent.paste(screen.getByTestId("workspace-files"), pasted(["lost.md", "kept.md", "draft.md"]));
    await waitFor(() => expect(tile(coordinator, "draft.md")).toBeInTheDocument());
    await waitFor(() => expect(tile(coordinator, "lost.md")).toHaveAttribute("title", "This file is not on this computer: add it again."));

    const revision = coordinator.revision;

    fireEvent.click(tile(coordinator, "kept.md"));
    fireEvent.click(tile(coordinator, "draft.md"), { shiftKey: true });
    fireEvent.keyDown(screen.getByTestId("workspace-files-grid"), { key: "Delete" });

    expect(coordinator.state.files.map((file) => file.name)).toEqual(["lost.md"]);
    expect(coordinator.revision).toBe(revision + 1);

    const undo = await screen.findByRole("button", { name: "Undo" });

    act(() => undo.click());

    expect(coordinator.state.files.map((file) => file.name)).toEqual(["lost.md", "kept.md", "draft.md"]);
  });

  it("finds a file missing here again once its content is added again", async () => {
    const { coordinator, missing } = setup();
    const lost = "This file is not on this computer: add it again.";

    fireEvent.paste(screen.getByTestId("workspace-files"), pasted(["lost.md"]));
    await waitFor(() => expect(tile(coordinator, "lost.md")).toHaveAttribute("title", lost));

    const revision = coordinator.revision;

    missing.delete("lost.md");
    fireEvent.paste(screen.getByTestId("workspace-files"), pasted(["lost.md"]));

    await waitFor(() => expect(tile(coordinator, "lost.md")).not.toHaveAttribute("title", lost));
    expect(coordinator.revision).toBe(revision);
  });

  it("renames only the name, keeping the extension beside the field", async () => {
    const { coordinator } = setup();

    fireEvent.paste(screen.getByTestId("workspace-files"), pasted(["brief.md", "notes.md"]));
    await waitFor(() => expect(tile(coordinator, "notes.md")).toBeInTheDocument());

    fireEvent.click(tile(coordinator, "brief.md"));
    fireEvent.keyDown(screen.getByTestId("workspace-files-grid"), { key: "F2" });
    fireEvent.change(await screen.findByTestId("workspace-file-name-input"), { target: { value: "notes" } });
    fireEvent.click(screen.getByTestId("workspace-file-rename-save"));

    expect(await screen.findByText("Another file is called notes.md.")).toBeInTheDocument();

    fireEvent.change(screen.getByTestId("workspace-file-name-input"), { target: { value: "plan" } });
    fireEvent.click(screen.getByTestId("workspace-file-rename-save"));

    await waitFor(() => expect(coordinator.state.files[0]?.name).toBe("plan.md"));
  });
});
