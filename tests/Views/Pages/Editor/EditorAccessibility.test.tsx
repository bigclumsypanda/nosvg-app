// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useState } from "react";
import { describe, expect, it, type Mock, vi } from "vitest";

import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { FrameCrudService } from "@/Application/Projects/ProjectFiles/Models/FrameCrudService";
import { ProjectFileServiceFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFileServiceFactory";
import { ProjectFrameSessionFactory } from "@/Application/Projects/ProjectFiles/Models/ProjectFrameSessionFactory";
import type { FrameId } from "@/Domain/Project/Types/FrameId";
import { MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { InspectorPanel } from "@/Views/Containers/Editor/InspectorPanel";
import { PackLayersTree } from "@/Views/Containers/Editor/Layers/PackLayersTree";
import { EditorCommands } from "@/Views/Models/Editor/Commands/EditorCommands";
import type { WorkspaceSelection } from "@/Views/Models/Editor/Workspace/Interfaces/WorkspaceSelection";
import { WorkspaceSelectionModel } from "@/Views/Models/Editor/Workspace/WorkspaceSelectionModel";
import { EditorShell } from "@/Views/Pages/Editor/EditorShell";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { I18nInitializer } from "@/Views/Translations";
import { FakeDrawingMode } from "@test/Fakes/FakeDrawingMode";
import { FakeEditorWorkspace } from "@test/Fakes/FakeEditorWorkspace";
import { InMemoryProjectFilePort } from "@test/Fakes/InMemoryProjectFilePort";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

class TestResizeObserver
{
  observe(): void
  {}

  unobserve(): void
  {}

  disconnect(): void
  {}
}

Object.defineProperty(window, "ResizeObserver", {
  configurable: true,
  value: TestResizeObserver,
});

interface Spies
{
  readonly onNavigateHome: Mock<() => void>;
  readonly onNavigateProject: Mock<() => void>;
  readonly onNavigateDocument: Mock<(direction: "previous" | "next") => Promise<void>>;
  readonly onSaveAs: Mock<() => Promise<void>>;
  readonly onExport: Mock<() => Promise<void>>;
  readonly onViewportCommand: Mock<(command: "zoom-out" | "zoom-reset" | "fit" | "zoom-in") => void>;
}

function createSpies(): Spies
{
  return {
    onNavigateHome: vi.fn(() => undefined),
    onNavigateProject: vi.fn(() => undefined),
    onNavigateDocument: vi.fn(() => Promise.resolve()),
    onSaveAs: vi.fn(() => Promise.resolve()),
    onExport: vi.fn(() => Promise.resolve()),
    onViewportCommand: vi.fn(),
  };
}

function dispatchKey(key: string, modifiers: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean } = {}): void
{
  fireEvent.keyDown(window, { key, ...modifiers });
}

describe("keyboard-only editing path", () => {
  async function packFixture()
  {
    const bridge = new MockNativeBridge({ files: {} });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();
    const preferences = PreferencesServiceFactory.create(persistence.preferences);
    const port = new InMemoryProjectFilePort();
    const service = ProjectFileServiceFactory.create(port);
    service.createProject("Site");
    const coordinator = service.coordinator();

    if (coordinator === null) {
      throw new Error("expected a coordinator");
    }

    const packId = coordinator.state.packs[0]?.id;

    if (packId === undefined) {
      throw new Error("expected one pack");
    }

    const created = FrameCrudService.createFrameWithContent(coordinator, { packId, name: "House" }, {
      manifest: fixtureManifest(),
      artwork: FIXTURE_ARTWORK,
      preview: null,
      references: {},
    });

    if (created.frameId === null) {
      throw new Error("expected a content frame");
    }

    const blankId = coordinator.state.packs[0]?.frameOrder.find((id) => id !== created.frameId);

    if (blankId !== undefined) {
      FrameCrudService.deleteFrame(coordinator, blankId);
    }

    const session = ProjectFrameSessionFactory.create({ service, port, frameId: created.frameId, path: null });

    return { bridge, persistence, preferences, service, session, frameId: created.frameId, packId };
  }

  function KeyboardPathShell({ value }: { readonly value: Awaited<ReturnType<typeof packFixture>> })
  {
    const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);

    const [project, setProject] = useState(() => {
      const current = value.service.current();

      if (current === null) {
        throw new Error("expected a project");
      }

      return current;
    });

    const [selection, setSelection] = useState<WorkspaceSelection>(() => WorkspaceSelectionModel.initial(project));
    const spies = createSpies();

    const commands = EditorCommands.create({
      session: value.session,
      onNavigateHome: spies.onNavigateHome,
      onNavigateProject: spies.onNavigateProject,
      onNavigateDocument: spies.onNavigateDocument,
      onExport: spies.onExport,
      onViewportCommand: spies.onViewportCommand,
    });

    useEffect(() =>
      value.service.subscribe(() => {
        const current = value.service.current();

        if (current !== null) {
          setProject(current);
          setSelection((previous) => WorkspaceSelectionModel.ensureValid(current, previous));
        }
      }), [value.service]);

    const refresh = (): void => {
      const current = value.service.current();

      if (current !== null) {
        setProject(current);
        setSelection((previous) => WorkspaceSelectionModel.ensureValid(current, previous));
      }
    };

    return (
      <PreferencesProvider preferences={value.preferences}>
        <EditorShell
          drawing={FakeDrawingMode.create()}
          workspace={FakeEditorWorkspace.create()}
          bridge={value.bridge}
          commands={commands}
          platform="linux"
          session={value.session}
          slots={{
            layers: (
              <PackLayersTree
                activeFrameId={selection.activeFrameId}
                activePackId={selection.activePackId}
                liveFrameId={value.frameId}
                project={project}
                projectFiles={value.service}
                selectedIds={selectedIds}
                onChanged={refresh}
                onSelectFrame={(frameId: FrameId) => {
                  const current = value.service.current();

                  if (current !== null) {
                    setSelection(WorkspaceSelectionModel.forFrame(current, frameId));
                  }
                }}
                onSelectionChange={setSelectedIds}
              />
            ),
            preview: <div aria-label="Preview" tabIndex={0} />,
            chat: <textarea aria-label="Composer" />,
            inspector: <InspectorPanel selectedIds={selectedIds} session={value.session} />,
            drawing: <div />,
          }}
        />
      </PreferencesProvider>
    );
  }

  it("selects in the tree, renames, edits Inspector geometry, undoes, saves and exports", async () => {
    I18nInitializer.setup("en");
    const value = await packFixture();

    render(<KeyboardPathShell value={value} />);
    await screen.findByTestId("editor-toolbar");

    const tree = await screen.findByRole("tree", { name: "Semantic layers" });
    fireEvent.focus(tree);
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowRight" });
    await waitFor(() => expect(screen.getAllByText("Wall body").length).toBeGreaterThan(0));
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    fireEvent.keyDown(tree, { key: "ArrowDown" });
    const wallBodyText = screen.getAllByText("Wall body")[0]!;
    const row = wallBodyText.closest('[role="treeitem"]');
    await waitFor(() => expect(row).toHaveAttribute("aria-selected", "true"));

    fireEvent.keyDown(row!, { key: "F2" });
    const rename = await screen.findByRole("textbox", { name: "Rename Wall body" });
    fireEvent.change(rename, { target: { value: "House shell" } });
    fireEvent.keyDown(rename, { key: "Enter" });
    expect(await screen.findByText("House shell")).toBeInTheDocument();

    dispatchKey("z", { ctrlKey: true });
    await waitFor(() => expect(screen.getAllByText("Wall body").length).toBeGreaterThan(0));

    const xField = await screen.findByLabelText("X");
    const initialX = Number((xField as HTMLInputElement).value);
    xField.focus();
    fireEvent.change(xField, { target: { value: "12" } });
    fireEvent.keyDown(xField, { key: "Enter" });
    await waitFor(() => expect(screen.getByLabelText("X")).toHaveValue(12));

    dispatchKey("z", { ctrlKey: true });
    await waitFor(() => expect(screen.getByLabelText("X")).toHaveValue(initialX));

    dispatchKey("s", { ctrlKey: true });
    await waitFor(() => expect(value.service.persistedRevision).toBe(value.service.revision));

    dispatchKey("e", { ctrlKey: true, shiftKey: true });

    value.session.dispose();
    await value.persistence.close();
  });
});
