// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { NoSvgAgentRunResult } from "@/Application/Agents/Interfaces/NoSvgAgentRunResult";
import { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import { DocumentStoreServiceFactory } from "@/Application/Documents/Store/DocumentStoreServiceFactory";
import { HomeServiceFactory } from "@/Application/Home/Models/HomeServiceFactory";
import { DatabaseServiceFactory } from "@/Application/Persistence/Database/DatabaseServiceFactory";
import { PreferencesServiceFactory } from "@/Application/Preferences/Models/PreferencesServiceFactory";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { DocumentIdFactory } from "@/Domain/Document/Models/DocumentIdFactory";
import { MOCK_ARTWORK, MockDocumentStore, MockNativeBridge } from "@/Infrastructure/Native/Mock/Models/MockNativeBridge";

import { ToolActivityCard } from "@/Views/Containers/Chat/ToolActivityCard";
import { NewDocumentDialog } from "@/Views/Containers/Documents/NewDocumentDialog";
import { InspectorPanel } from "@/Views/Containers/Editor/InspectorPanel";
import { PackLayersTree } from "@/Views/Containers/Editor/Layers/PackLayersTree";
import { type CapturedSelectionExport, SelectionExportDialog } from "@/Views/Containers/Editor/SelectionExportDialog";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";
import type { DocumentChatTurnRequest } from "@/Views/Models/Chat/Types/DocumentChatTurnRequest";
import { EditorCommands } from "@/Views/Models/Editor/Commands/EditorCommands";
import { PackChatPanel } from "@/Views/Pages/Chat/PackChatPanel";
import { EditorShell } from "@/Views/Pages/Editor/EditorShell";
import { HomeScreen } from "@/Views/Pages/Home/HomeScreen";
import { PreferencesProvider } from "@/Views/Providers/Preferences/preferences-provider";
import { I18nInitializer } from "@/Views/Translations";

import { assertAccessibleTree } from "@test/a11y-helpers";
import { EditorSessionFixtures } from "@test/EditorSessionFixtures";
import { FakeDrawingMode } from "@test/Fakes/FakeDrawingMode";
import { FakeEditorWorkspace } from "@test/Fakes/FakeEditorWorkspace";
import { fakeMcpServerController } from "@test/Fakes/FakeMcpServerController";
import { piProviderSummary } from "@test/Fakes/FakePiAppRuntime";
import { FakePiProviderRegistry } from "@test/Fakes/FakePiProviderRegistry";
import { openProjectWithFrame } from "@test/ProjectFileFixtures";
import { renderWithNotifications } from "@test/render-with-notifications";
import { FIXTURE_ARTWORK, fixtureManifest } from "@test/TransactionFixtures";

const DOCUMENT_PATH = "/srv/project/house.nosvg";

class TestResizeObserver
{
  observe(): void
  {}

  unobserve(): void
  {}

  disconnect(): void
  {}
}

Object.defineProperty(window, "ResizeObserver", { configurable: true, value: TestResizeObserver });

function configuredProvider(): PiProviderRegistry
{
  return new FakePiProviderRegistry([piProviderSummary()]);
}

async function editorFixture()
{
  const bridge = new MockNativeBridge({
    files: {
      [DOCUMENT_PATH]: MockDocumentStore.encodeMock({
        manifest: fixtureManifest(),
        artwork: FIXTURE_ARTWORK,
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

describe("automated accessibility invariants (axe-like)", () => {
  it("passes the audit on the Editor surface with real Layers and Inspector", async () => {
    const value = await editorFixture();

    const commands = EditorCommands.create({
      session: value.session,
      onNavigateHome: () => undefined,
      onNavigateProject: () => undefined,
      onNavigateDocument: () => Promise.resolve(),
    });

    const { service: projectFiles } = openProjectWithFrame({
      content: { manifest: fixtureManifest(), artwork: FIXTURE_ARTWORK },
    });

    const packProject = projectFiles.current();

    if (packProject === null) {
      throw new Error("expected a project");
    }

    const packSelection = { activePackId: packProject.packs[0]?.id ?? null, activeFrameId: packProject.packs[0]?.frameOrder[0] ?? null };

    render(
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
                activeFrameId={packSelection.activeFrameId}
                activePackId={packSelection.activePackId}
                liveFrameId={null}
                project={packProject}
                projectFiles={projectFiles}
                selectedIds={[]}
                onChanged={() => undefined}
                onSelectFrame={() => undefined}
                onSelectionChange={() => undefined}
              />
            ),
            preview: <div aria-label="Preview" tabIndex={0} />,
            chat: <textarea aria-label="Chat composer" />,
            inspector: <InspectorPanel selectedIds={[]} session={value.session} />,
            drawing: <div />,
          }}
        />
      </PreferencesProvider>,
    );

    await screen.findByTestId("editor-toolbar");
    await screen.findByRole("tree", { name: "Semantic layers" });

    assertAccessibleTree(document.body);

    for (const separator of screen.getAllByRole("separator")) {
      expect(separator.getAttribute("aria-label")).toBeTruthy();
      expect(separator.tabIndex).toBeGreaterThanOrEqual(0);
    }

    value.session.dispose();
    await value.persistence.close();
  });

  it("passes the audit on the Chat panel and announces measured live regions", async () => {
    const persistence = DatabaseServiceFactory.create(new MockNativeBridge());
    await persistence.init();
    const store = new ScopedChatStore(persistence.chat);

    class FakeRunner implements ChatTurnRunner
    {
      runTurn(request: DocumentChatTurnRequest): Promise<{ runId: string; result: NoSvgAgentRunResult }>
      {
        const base = {
          agentId: "nosvg-svg-editor",
          mode: "svg-editor" as const,
          contextKey: `project:project-1/pack:pack-1/frame:-/chat:${request.chatId}`,
          turnId: "turn-1",
        };

        request.onEvent({
          ...base,
          type: "generation-started",
          profileId: "p1",
          modelId: "m1",
          stepLimit: 8,
        });

        request.onEvent({ ...base, type: "text-delta", stepNumber: 1, delta: "done" });

        request.onEvent({
          ...base,
          type: "generation-completed",
          outcome: "completed",
          finalText: "done",
          steps: 1,
          toolCalls: 0,
        });

        return Promise.resolve({
          runId: "run-1",
          result: {
            outcome: "completed",
            finalText: "done",
            steps: [],
            committedOperationIds: [],
            eventsDelivered: 3,
          },
        });
      }

      switchContext(): void
      {}
    }

    const { unmount } = render(
      <PackChatPanel
        projectId="project-1"
        packId="pack-1"
        packName="Pack 1"
        mentionItems={[]}
        store={store}
        runner={new FakeRunner()}
        providerRegistry={configuredProvider()}
        onOpenAiSettings={() => undefined}
        onOpenArchivedChats={() => undefined}
        mcpServer={fakeMcpServerController()}
        onOpenMcpSettings={() => undefined}
        onUndo={() => undefined}
      />,
    );

    await screen.findByRole("log", { name: "Chat transcript" });
    assertAccessibleTree(document.body);

    expect(screen.getByRole("log")).toHaveAttribute("aria-live", "off");
    expect(screen.getByRole("status", { hidden: true })).toHaveAttribute("aria-live", "polite");

    unmount();
    await persistence.close();
  });

  it("passes the audit on Home with recent documents and projects", async () => {
    const bridge = new MockNativeBridge({ files: { "/home/icon.nosvg": "indexed document" } });
    const persistence = DatabaseServiceFactory.create(bridge);
    await persistence.init();

    await persistence.documents.upsert({
      id: "home-doc",
      filePath: "/home/icon.nosvg",
      fileName: "icon.nosvg",
      updatedAt: "2026-09-05T12:00:00.000Z",
    });

    await persistence.recents.recordEdit("home-doc", "2026-09-05T12:00:00.000Z");

    const service = HomeServiceFactory.create(bridge, persistence);
    const pages = { providers: null, skills: null, servers: null, mcpMode: null, settings: null, about: null };

    renderWithNotifications(
      <HomeScreen
        service={service}
        settings={{
          pages,
          status: { readyProviders: 1, models: 4, defaultModel: "Model A", skills: 2, servers: 1, serversOnByDefault: 1, mcpModeRunning: true, mcpModePort: 7331 },
        }}
      />,
    );

    await screen.findByTestId("home-document-card");

    assertAccessibleTree(document.body);
    service.dispose();
  });

  it("passes the audit on the export and new-document dialogs", async () => {
    const snapshot = {
      id: DocumentIdFactory.create(),
      revision: 3,
      manifest: fixtureManifest(),
      artwork: MOCK_ARTWORK,
      preview: null,
      references: {},
    } as CapturedSelectionExport["snapshot"];

    const exportDialog = render(
      <SelectionExportDialog
        request={{ snapshot, layerIds: [] }}
        onCancel={() => undefined}
        onExport={() => Promise.resolve()}
      />,
    );

    await screen.findByRole("dialog");
    assertAccessibleTree(document.body);
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    exportDialog.unmount();

    render(<NewDocumentDialog project={null} onCancel={() => undefined} onCreate={() => undefined} />);
    await screen.findByRole("dialog");
    assertAccessibleTree(document.body);
    expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
  });

  it("moves focus into the export dialog, traps Tab and closes on Escape", async () => {
    const snapshot = {
      id: DocumentIdFactory.create(),
      revision: 3,
      manifest: fixtureManifest(),
      artwork: MOCK_ARTWORK,
      preview: null,
      references: {},
    } as CapturedSelectionExport["snapshot"];

    const onCancel = vi.fn();

    render(
      <SelectionExportDialog
        request={{ snapshot, layerIds: [] }}
        onCancel={onCancel}
        onExport={() => Promise.resolve()}
      />,
    );

    const dialog = await screen.findByRole("dialog");

    await waitFor(() => {
      expect(dialog.contains(document.activeElement)).toBe(true);
    });

    fireEvent.keyDown(dialog, { key: "Tab" });
    expect(dialog.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("accepts labeled inline alertdialog confirmations without modal semantics", () => {
    const { container } = render(
      <div role="alertdialog" aria-label="Delete this chat?" tabIndex={-1}>
        <button type="button">Delete</button>
      </div>,
    );

    assertAccessibleTree(container);
  });

  it("associates tool detail expanders with their detail region", () => {
    I18nInitializer.setup("en");

    render(
      <>
        <ToolActivityCard
          activity={{
            toolCallId: "call-1",
            toolName: "update_layer_attributes",
            kind: "mutation",
            status: "succeeded",
            summary: "Fill",
            detail: "opacity 0.5",
            revision: 4,
            operationId: "op-1",
            durationMs: 3,
            affectedIds: [],
          }}
        />
        <ToolActivityCard
          activity={{
            toolCallId: "call-2",
            toolName: "get_layer",
            kind: "read",
            status: "succeeded",
            summary: null,
            detail: "moved",
            revision: null,
            operationId: null,
            durationMs: null,
            affectedIds: [],
          }}
        />
      </>,
    );

    const first = screen.getByRole("button", { name: /Details: Changed attributes/ });
    expect(first).toHaveAttribute("aria-expanded", "false");
    const controls = first.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    fireEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "true");
    const region = document.getElementById(controls!);
    expect(region?.textContent).toContain("opacity 0.5");
    expect(screen.getByRole("button", { name: /Details: Read layer/ })).toHaveAttribute("aria-expanded", "false");
  });
});
