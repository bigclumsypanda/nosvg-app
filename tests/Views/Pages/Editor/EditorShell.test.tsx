// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { EditorCommands } from "@/Views/Models/Editor/Commands/EditorCommands";
import { FullViewStore } from "@/Views/Models/Editor/Layout/Models/FullViewStore";
import { EditorShell } from "@/Views/Pages/Editor/EditorShell";
import { EditLockProvider } from "@/Views/Providers/EditLock/edit-lock-provider";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { I18nInitializer } from "@/Views/Translations";
import { EditorSessionFixtures } from "@test/EditorSessionFixtures";
import { FakeDrawingMode } from "@test/Fakes/FakeDrawingMode";
import { FakeEditorWorkspace } from "@test/Fakes/FakeEditorWorkspace";

const DOCUMENT_PATH = "/srv/project/house.nosvg";

type ResizeCallback = (entries: readonly { contentRect: { width: number; height: number }; target: Element }[]) => void;

const shellResizeObservers = new Map<ResizeCallback, Element | null>();

class TestResizeObserver
{
  private readonly callback: ResizeCallback;

  constructor(callback: ResizeCallback)
  {
    this.callback = callback;
    shellResizeObservers.set(callback, null);
  }

  observe(target: Element): void
  {
    shellResizeObservers.set(this.callback, target);
  }

  unobserve(): void
  {}

  disconnect(): void
  {
    shellResizeObservers.delete(this.callback);
  }
}

function fireShellResize(width: number, height: number): void
{
  for (const [callback, target] of [...shellResizeObservers]) {
    if (target === null) {
      continue;
    }

    const testId = target instanceof HTMLElement ? target.dataset["testid"] : undefined;

    if (testId !== "editor-shell" && testId !== "preview-container") {
      continue;
    }

    callback([{ contentRect: { width, height }, target }]);
  }
}

Object.defineProperty(window, "ResizeObserver", {
  configurable: true,
  value: TestResizeObserver,
});

async function fixture()
{
  const bridge = new MockNativeBridge({
    files: {
      [DOCUMENT_PATH]: MockDocumentStore.encodeMock({
        manifest: MockDocumentStore.createManifest({ document: { name: "House" } }),
        artwork: MOCK_ARTWORK,
      }),
    },
    scopes: { projectRoots: ["/srv/project"] },
  });

  const persistence = DatabaseServiceFactory.create(bridge);
  await persistence.init();
  const preferences = PreferencesServiceFactory.create(persistence.preferences);

  const store = DocumentStoreServiceFactory.create(bridge, {
    userSelectedFiles: [],
    userSelectedDirectories: [],
    projectRoots: ["/srv/project"],
  });

  const opened = await store.openDocument(DOCUMENT_PATH);

  const session = EditorSessionFixtures.fromOpened({
    documentId: DocumentIdFactory.create(),
    opened,
    project: { id: "project", name: "Project" },
    store,
    navigation: [
      { id: "current", filePath: DOCUMENT_PATH, fileName: "house.nosvg", title: "House" },
    ],
  });

  return { bridge, persistence, preferences, session };
}

function renderShell(fixtureValue: Awaited<ReturnType<typeof fixture>>, onCommand = () => undefined, drawing = FakeDrawingMode.create(), fullView = false, editLock = new ProjectEditLock())
{
  const fullViewStore = new FullViewStore();
  fullViewStore.set(fullView);
  const { bridge, preferences, session } = fixtureValue;

  const commands = EditorCommands.create({
    session,
    onNavigateHome: onCommand,
    onNavigateProject: onCommand,
    onNavigateDocument: () => Promise.resolve(),
  });

  return render(
    <PreferencesProvider preferences={preferences}>
      <EditLockProvider lock={editLock}>
        <EditorShell
          drawing={drawing}
          fullView={fullViewStore}
          workspace={FakeEditorWorkspace.create()}
          bridge={bridge}
          commands={commands}
          platform="linux"
          session={session}
          slots={{
            layers: <p>Layers slot</p>,
            preview: <p>Preview slot</p>,
            chat: <input aria-label="Composer" />,
            inspector: <p>Inspector slot</p>,
            drawing: <p>Drawing slot</p>,
            strips: { layers: <p>Layers strip</p>, inspector: <p>Inspector strip</p>, chat: <p>Chat strip</p> },
          }}
        />
      </EditLockProvider>
    </PreferencesProvider>,
  );
}

describe("EditorShell drawing mode", () => {
  it("replaces the side panels with the drawing panel and folds the chat away without unmounting it", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value, () => undefined, FakeDrawingMode.create({ active: true, available: true }));
    const panel = await screen.findByText("Drawing slot");

    expect(panel.compareDocumentPosition(screen.getByText("Preview slot")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Layers slot")).not.toBeInTheDocument();
    expect(screen.getByText("Inspector slot").closest("[inert]")).not.toBeNull();
    expect(screen.getByLabelText("Composer").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("Preview slot")).toBeInTheDocument();

    value.session.dispose();
    await value.persistence.close();
  });

  it("docks the panel to the side the user chose", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value, () => undefined, FakeDrawingMode.create({ active: true, available: true, side: "right" }));
    const panel = await screen.findByText("Drawing slot");
    const canvas = screen.getByText("Preview slot");

    expect(canvas.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    value.session.dispose();
    await value.persistence.close();
  });

  it("restores the full layout when the mode is left", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    const view = renderShell(value, () => undefined, FakeDrawingMode.create({ active: true, available: true, side: "right" }));
    await screen.findByText("Drawing slot");
    view.unmount();
    renderShell(value);

    expect(await screen.findByText("Layers slot")).toBeInTheDocument();
    expect(screen.getByText("Inspector slot")).toBeInTheDocument();
    expect(screen.getByLabelText("Composer")).toBeInTheDocument();

    value.session.dispose();
    await value.persistence.close();
  });
});

describe("EditorShell full view", () => {
  it("folds panels and the rail out of reach while keeping them mounted, so a running chat survives", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value, () => undefined, FakeDrawingMode.create(), true);
    const composer = await screen.findByLabelText("Composer");

    expect(composer.closest("[inert]")).not.toBeNull();
    expect(screen.getByText("Layers slot").closest("[inert]")).not.toBeNull();
    expect(screen.getByText("Inspector slot").closest("[inert]")).not.toBeNull();
    expect(screen.getByTestId("workspace-rail")).toHaveAttribute("inert");
    expect(screen.getByText("Preview slot").closest("[inert]")).toBeNull();

    value.session.dispose();
    await value.persistence.close();
  });
});

describe("EditorShell folded panels", () => {
  it("folds a panel to its strip from the title bar, keeps its content mounted, and unfolds it from the strip", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value);
    const composer = await screen.findByLabelText("Composer");

    fireEvent.click(screen.getByTestId("panel-fold-chat"));
    fireEvent.click(screen.getByTestId("panel-fold-layers"));

    expect(screen.getByText("Chat strip")).toBeInTheDocument();
    expect(screen.getByText("Layers strip")).toBeInTheDocument();
    expect(composer.closest("[inert]")).not.toBeNull();
    expect(screen.getByText("Inspector slot").closest("[inert]")).toBeNull();
    await waitFor(async () => expect(await value.preferences.getPanelFolds()).toEqual({ layers: true, inspector: false, chat: true }));

    fireEvent.click(screen.getByTestId("panel-fold-chat"));

    expect(screen.queryByText("Chat strip")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Composer").closest("[inert]")).toBeNull();

    value.session.dispose();
    await value.persistence.close();
  });
});

describe("EditorShell", () => {
  it("renders the block layout with three keyboard-accessible separators", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value);

    expect(await screen.findByTestId("editor-toolbar")).toBeInTheDocument();
    expect(screen.getAllByRole("separator")).toHaveLength(3);
    expect(screen.getByText("Layers slot")).toBeInTheDocument();
    expect(screen.getByText("Inspector slot")).toBeInTheDocument();

    for (const separator of screen.getAllByRole("separator")) {
      expect(separator.tabIndex).toBeGreaterThanOrEqual(0);
      expect(separator.getAttribute("aria-label")).toBeTruthy();
      expect(separator.getAttribute("aria-orientation")).toBeTruthy();
    }

    value.session.dispose();
    await value.persistence.close();
  });

  it("reflects transaction and persistence state in Undo, Redo and Save", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value);

    const undo = await screen.findByRole("button", { name: "Undo" });
    const redo = screen.getByRole("button", { name: "Redo" });
    const save = screen.getByRole("button", { name: "Save" });
    expect(undo).toBeDisabled();
    expect(redo).toBeDisabled();
    expect(save).toBeDisabled();

    value.session.engine.submit({
      source: "human",
      baseRevision: value.session.engine.revision,
      operations: [
        { type: "set_property", targetId: "layer-1", attribute: "fill", value: "#00ff00" },
      ],
    });

    await waitFor(() => {
      expect(undo).toBeEnabled();
      expect(save).toBeEnabled();
    });

    fireEvent.click(undo);
    await waitFor(() => expect(redo).toBeEnabled());
    fireEvent.click(redo);
    await waitFor(() => expect(redo).toBeDisabled());
    fireEvent.click(save);
    await waitFor(() => expect(save).toBeDisabled());
    expect(value.bridge.calls).toContain("saveDocument");

    value.session.dispose();
    await value.persistence.close();
  });

  it("keeps Undo and Redo, buttons and shortcuts alike, from the user while an agent works", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    const editLock = new ProjectEditLock();
    renderShell(value, () => undefined, FakeDrawingMode.create(), false, editLock);

    value.session.engine.submit({ source: "human", baseRevision: value.session.engine.revision, operations: [{ type: "set_property", targetId: "layer-1", attribute: "fill", value: "#00ff00" }] });

    const undo = await screen.findByRole("button", { name: "Undo" });

    await waitFor(() => expect(undo).toBeEnabled());

    const release = editLock.acquire("agent");

    await waitFor(() => expect(undo).toBeDisabled());
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(value.session.canUndo).toBe(true);

    release();
    await waitFor(() => expect(undo).toBeEnabled());

    value.session.dispose();
    await value.persistence.close();
  });

  it("does not steal undo from the chat composer", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    let commandCount = 0;

    renderShell(value, () => {
      commandCount += 1;
    });

    const composer = await screen.findByRole("textbox", { name: "Composer" });

    fireEvent.keyDown(composer, { key: "z", ctrlKey: true });
    expect(commandCount).toBe(0);

    value.session.dispose();
    await value.persistence.close();
  });

  it("keeps the same document and engine revision across preview container resizes", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value);
    await screen.findByTestId("editor-toolbar");

    const engine = value.session.engine;
    const revision = engine.revision;
    const preview = screen.getByTestId("preview-container");
    expect(preview).toBeInTheDocument();
    expect(screen.getByText("Preview slot")).toBeInTheDocument();

    fireShellResize(900, 700);
    fireShellResize(700, 500);

    await waitFor(() => {
      expect(screen.getByTestId("preview-container")).toBeInTheDocument();
    });

    expect(value.session.engine).toBe(engine);
    expect(value.session.engine.revision).toBe(revision);
    expect(screen.getByText("Preview slot")).toBeInTheDocument();

    value.session.dispose();
    await value.persistence.close();
  });

  it("disables unwired document actions and omits duplicate viewport controls", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    renderShell(value);
    await screen.findByTestId("editor-toolbar");

    expect(screen.queryByRole("button", { name: "More document actions" })).not.toBeInTheDocument();

    const saveAs = screen.getByRole("button", { name: "Save project as…" });

    expect(saveAs).toBeDisabled();
    expect(saveAs).toHaveAttribute("data-available", "false");

    for (const name of ["Zoom out", "100%", "Fit preview", "Zoom in"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }

    expect(screen.getByRole("button", { name: "Undo" })).toBeDisabled();
    expect(value.session.engine.canUndo).toBe(false);

    value.session.dispose();
    await value.persistence.close();
  });

  it("shows wired document actions as toolbar icons without duplicating viewport controls", async () => {
    I18nInitializer.setup("en");
    const value = await fixture();
    const { preferences, session } = value;
    const onSaveAs = vi.fn(() => Promise.resolve());

    const commands = EditorCommands.create({
      session,
      onNavigateHome: () => undefined,
      onNavigateProject: () => undefined,
      onNavigateDocument: () => Promise.resolve(),
      onViewportCommand: () => undefined,
      onExport: () => Promise.resolve(),
      onSaveAs,
    });

    render(
      <PreferencesProvider preferences={preferences}>
        <EditorShell
          drawing={FakeDrawingMode.create()}
          workspace={FakeEditorWorkspace.create()}
          bridge={value.bridge}
          commands={commands}
          platform="linux"
          session={session}
          slots={{
            layers: <p>Layers slot</p>,
            preview: <p>Preview slot</p>,
            chat: <input aria-label="Composer" />,
            inspector: <p>Inspector slot</p>,
            drawing: <div />,
          }}
        />
      </PreferencesProvider>,
    );

    await screen.findByTestId("editor-toolbar");

    const saveAs = screen.getByRole("button", { name: "Save project as…" });
    expect(saveAs).toBeEnabled();
    expect(saveAs).toHaveAttribute("title", expect.stringContaining("Save project as…"));
    expect(screen.queryByRole("button", { name: "Duplicate frame into new project" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close document" })).not.toBeInTheDocument();

    fireEvent.click(saveAs);
    await waitFor(() => expect(onSaveAs).toHaveBeenCalledOnce());
    expect(screen.queryByRole("button", { name: "Zoom out" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Fit preview" })).not.toBeInTheDocument();

    expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument();

    value.session.dispose();
    await value.persistence.close();
  });
});
