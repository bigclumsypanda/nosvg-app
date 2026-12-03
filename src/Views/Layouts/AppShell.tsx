import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { ProjectMentionRegistryFactory } from "@/Application/Chat/Mentions/Models/ProjectMentionRegistryFactory";
import { BrowserFileDropReader } from "@/Application/Documents/FileDrop/BrowserFileDropReader";
import type { NewDocumentSettings } from "@/Application/Documents/Interfaces/NewDocumentSettings";
import type { HomeService } from "@/Application/Home/Interfaces/HomeService";
import type { McpServices } from "@/Application/Mcp/Interfaces/McpServices";
import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import { FrameDocumentId } from "@/Application/Projects/ProjectFiles/Models/FrameDocumentId";
import { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";
import type { PiAppRuntime } from "@/Application/Providers/Pi/Interfaces/PiAppRuntime";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import type { PackId } from "@/Domain/Project/Types/PackId";

import { AppShellCloseDialog } from "@/Views/Containers/App/AppShellCloseDialog";
import { LogViewerDialog } from "@/Views/Containers/App/LogViewerDialog";
import { WorkspaceEmptyShell } from "@/Views/Containers/App/WorkspaceEmptyShell";
import { NewDocumentDialog } from "@/Views/Containers/Documents/NewDocumentDialog";
import { DrawingSidebar } from "@/Views/Containers/Editor/Drawing/DrawingSidebar";
import { ProjectSwitcher } from "@/Views/Containers/Editor/ProjectSwitcher";
import { type CapturedSelectionExport, SelectionExportDialog } from "@/Views/Containers/Editor/SelectionExportDialog";
import { PackCanvas } from "@/Views/Containers/Editor/Workspace/PackCanvas";
import { WorkspaceSidebar } from "@/Views/Containers/Editor/Workspace/WorkspaceSidebar";
import { ProjectAgentPage } from "@/Views/Containers/Projects/ProjectAgentPage";
import { ProjectSettingsPage } from "@/Views/Containers/Projects/ProjectSettingsPage";
import { useAgentConfigurationServices } from "@/Views/Hooks/App/useAgentConfigurationServices";
import { useAgentFollow } from "@/Views/Hooks/App/useAgentFollow";
import { useAgentRuntimes } from "@/Views/Hooks/App/useAgentRuntimes";
import { useAgentSetupStatus } from "@/Views/Hooks/App/useAgentSetupStatus";
import { useAppShellDocumentActions } from "@/Views/Hooks/App/useAppShellDocumentActions";
import { useAppUpdateInstallGuard } from "@/Views/Hooks/App/useAppUpdateInstallGuard";
import { useEditorCommandBus } from "@/Views/Hooks/App/useEditorCommandBus";
import { useEditorPanelStrips } from "@/Views/Hooks/App/useEditorPanelStrips";
import { useEditorSessionTransition } from "@/Views/Hooks/App/useEditorSessionTransition";
import { useEditorWorkspaceNavigation } from "@/Views/Hooks/App/useEditorWorkspaceNavigation";
import { useFrameLayerSelection } from "@/Views/Hooks/App/useFrameLayerSelection";
import { useFrameSvgImport } from "@/Views/Hooks/App/useFrameSvgImport";
import { useNativeOpenAndDropListeners } from "@/Views/Hooks/App/useNativeOpenAndDropListeners";
import { useProjectBranchFollowup } from "@/Views/Hooks/App/useProjectBranchFollowup";
import { useProjectCloseFlush } from "@/Views/Hooks/App/useProjectCloseFlush";
import { useProjectFileAccessor } from "@/Views/Hooks/App/useProjectFileAccessor";
import { useProjectMcpActivation } from "@/Views/Hooks/App/useProjectMcpActivation";
import { useScopedChatSessions } from "@/Views/Hooks/App/useScopedChatSessions";
import { useScreenTransition } from "@/Views/Hooks/App/useScreenTransition";
import { useSideRailMode } from "@/Views/Hooks/App/useSideRailMode";
import { useWorkspaceDrop } from "@/Views/Hooks/App/useWorkspaceDrop";
import { useWorkspaceProjectSave } from "@/Views/Hooks/App/useWorkspaceProjectSave";
import { useChatAttachmentFiles } from "@/Views/Hooks/Chat/useChatAttachmentFiles";
import { useDrawingMode } from "@/Views/Hooks/Editor/useDrawingMode";
import { useFullView } from "@/Views/Hooks/Editor/useFullView";
import { useLayerEditingMenu } from "@/Views/Hooks/Editor/useLayerEditingMenu";
import { useMissingProjectFiles } from "@/Views/Hooks/Editor/useMissingProjectFiles";
import { usePackWorkspace } from "@/Views/Hooks/Editor/usePackWorkspace";
import { useWorkspaceSessionSync } from "@/Views/Hooks/Editor/useWorkspaceSessionSync";
import { useFilesPage } from "@/Views/Hooks/Files/useFilesPage";
import { useWorkspaceFiles } from "@/Views/Hooks/Files/useWorkspaceFiles";
import { usePiModelListFreshness } from "@/Views/Hooks/Providers/usePiModelListFreshness";
import { useVectorizeEntry } from "@/Views/Hooks/Vectorize/useVectorizeEntry";
import { AppShellMainContent } from "@/Views/Layouts/AppShellMainContent";
import { EditorInspectorSurface } from "@/Views/Layouts/EditorInspectorSurface";
import { HomeTitleBar } from "@/Views/Layouts/HomeTitleBar";
import { ScreenCurtain } from "@/Views/Layouts/ScreenCurtain";
import { WelcomeTourButton } from "@/Views/Layouts/WelcomeTourButton";
import { WindowResizeGrips } from "@/Views/Layouts/WindowResizeGrips";
import { cn } from "@/Views/Lib/Cn/cn";
import { ChatFilePicturesContext } from "@/Views/Models/Chat/Files/ChatFilePicturesContext";
import type { ChatFilePictures } from "@/Views/Models/Chat/Files/Interfaces/ChatFilePictures";
import { ChatReferenceImageContext } from "@/Views/Models/Chat/References/ChatReferenceImageContext";
import type { EditorWorkspaceSlot } from "@/Views/Models/Editor/Workspace/Interfaces/EditorWorkspaceSlot";
import type { PackCanvasHandle } from "@/Views/Models/Editor/Workspace/Interfaces/PackCanvasHandle";
import { AboutPage } from "@/Views/Pages/About/AboutPage";
import { PackChatPanel } from "@/Views/Pages/Chat/PackChatPanel";
import { EditorShell } from "@/Views/Pages/Editor/EditorShell";
import { McpServerPage } from "@/Views/Pages/Settings/McpServerPage";
import { ProvidersPage } from "@/Views/Pages/Settings/ProvidersPage";
import { SettingsPage } from "@/Views/Pages/Settings/SettingsPage";
import { useAppInfo } from "@/Views/Providers/AppInfo/app-info-context";
import { EditLockProvider } from "@/Views/Providers/EditLock/edit-lock-provider";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";
import { usePersistence } from "@/Views/Providers/Persistence/persistence-context";

export function AppShell({
  homeService,
  bridge,
  piRuntime,
  mcpServices,
}: {
  readonly homeService: HomeService;
  readonly bridge: NativeBridge;
  readonly piRuntime: PiAppRuntime;
  readonly mcpServices: McpServices;
})
{
  const { t } = useTranslation();
  const appInfo = useAppInfo();
  const [selectionExport, setSelectionExport] = useState<CapturedSelectionExport | null>(null);
  const [newDocumentOpen, setNewDocumentOpen] = useState(false);
  const [errorLogOpen, setErrorLogOpen] = useState(false);
  const [mcpSnapshot, setMcpSnapshot] = useState<RemoteMcpSnapshot>({ projectId: null, servers: [], issues: [] });
  const canvasHandleRef = useRef<PackCanvasHandle | null>(null);
  const selectedLayerIdsRef = useRef<readonly string[]>([]);
  const generationStopRef = useRef<(() => Promise<void>) | null>(null);
  const { persistence } = usePersistence();
  // Transcripts stay local; the .nosvg file never contains chat rows.
  const { store: scopedChatStore, revision: chatSessionsRevision, restoredToken: restoredChatToken, markRestored } = useScopedChatSessions(persistence.chat, persistence.chatAttachmentSources);
  const scopedChatStoreRef = useRef(scopedChatStore);
  scopedChatStoreRef.current = scopedChatStore;

  const {
    activeSection,
    activeProjectFile,
    setActiveProjectFile,
    editorSession,
    editorSessionRef,
    showEditorRef,
    pendingTransition,
    showEditor,
    switchWorkspaceSession,
    leaveEditor,
    requestTransition,
    showProjectFileOpened,
    showProjectFileStateless,
    resolvePendingTransition,
    cancelPendingTransition,
  } = useEditorSessionTransition(homeService, t, generationStopRef);

  const projectWindowActive = activeProjectFile !== null && activeSection !== "home";
  const workspace = usePackWorkspace(homeService.projectFiles);
  const missingFiles = useMissingProjectFiles(homeService.projectFiles);
  const expectsEditor = projectWindowActive && workspace.activeFrame !== null;
  const screen = useScreenTransition({ bridge, platform: appInfo.platform, projectWindowActive, contentReady: !projectWindowActive || workspace.project !== null, expectsEditor });
  const { notify } = useNotifications();
  const chatAttachmentFiles = useChatAttachmentFiles(bridge);
  useWorkspaceSessionSync({ activeSection, workspace, editorSessionRef, switchWorkspaceSession, homeService, bridge });

  useProjectBranchFollowup({
    projectFiles: homeService.projectFiles,
    homeService,
    bridge,
    scopedChatStore,
    editorSessionRef,
    switchWorkspaceSession,
    setActiveProjectFile,
    t,
  });

  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const frameLayerSelection = useFrameLayerSelection({ activeFrameId: workspace.selection.activeFrameId, selectFrame: workspace.selectFrame });

  const [editLock] = useState(() => new ProjectEditLock());

  const activePackId = workspace.activePack?.id ?? null;
  const workspaceSelectPack = workspace.selectPack;

  const selectPackUnlessLocked = useCallback((packId: PackId): void => {
    if (editLock.state().agent && packId !== activePackId) {
      notify(t("editor:editLock.agentPacks"));

      return;
    }

    workspaceSelectPack(packId);
  }, [activePackId, editLock, notify, t, workspaceSelectPack]);

  const navigation = useEditorWorkspaceNavigation({
    selectPack: selectPackUnlessLocked,
    selectFrame: frameLayerSelection.selectFrame,
    setSelectedLayerIds: frameLayerSelection.setSelectedLayerIds,
  });

  const { selectedLayerIds } = frameLayerSelection;
  const { selectPack, selectFrame, setSelectedLayerIds, openProjectSettings, openAgentSettings, openArchivedChats, openMcpSettings, showInspector, showCanvas } = navigation;
  selectedLayerIdsRef.current = selectedLayerIds;
  const liveFrameId = editorSession === null ? null : FrameDocumentId.toFrameId(editorSession.documentId);

  const agentRunning = useSyncExternalStore(useCallback((listener: () => void) => editLock.subscribe(listener), [editLock]), () => editLock.state().agent);

  const drawing = useDrawingMode({
    projectFiles: homeService.projectFiles,
    activeFrameId: activeSection === "editor" ? workspace.selection.activeFrameId : null,
    liveFrameId,
    agentRunning,
    onChanged: workspace.refresh,
    notify: (message, tone) => notify(message, { tone }),
  });

  const layerEditingMenu = useLayerEditingMenu({ drawing, selectFrame });
  const fullView = useFullView({ drawingActive: drawing.active, view: navigation.view, showCanvas });
  const panelStrips = useEditorPanelStrips({ workspace, selectedLayerIds, agentRunning, selectFrame });

  useEffect(() => {
    if (drawing.active) {
      setSelectedLayerIds([]);
    }
  }, [drawing.active, setSelectedLayerIds]);

  const frameImport = useFrameSvgImport({
    workflows: homeService.workflows,
    project: workspace.project,
    activeFrameId: activeSection === "editor" && navigation.view === "canvas" ? workspace.selection.activeFrameId : null,
    selectedLayerIds,
    liveFrameId,
    readClipboardImage: () => bridge.readClipboardImage(),
    readClipboardText: () => bridge.readClipboardText(),
    selectFrame,
    selectLayers: setSelectedLayerIds,
    t,
  });

  const projectAccessor = useProjectFileAccessor(homeService.projectFiles, workspace.project !== null);
  const workspaceFiles = useWorkspaceFiles(projectAccessor, bridge);
  const workspaceFilesRef = useRef(workspaceFiles);
  workspaceFilesRef.current = workspaceFiles;

  const { agentResources, mcpConfiguration, referenceLibrary, librarySkills, libraryMcp, libraryRevision } = useAgentConfigurationServices(homeService, mcpServices, projectAccessor);

  const chatFilePictures = useMemo((): ChatFilePictures | null => {
    const thumbnails = workspaceFiles.thumbnails;

    return workspace.project === null || thumbnails === null ? null : { files: workspace.project.files, pictures: thumbnails };
  }, [workspace.project, workspaceFiles.thumbnails]);

  const resolveReferenceImage = useCallback((referenceId: string) => referenceLibrary?.image(referenceId) ?? null, [referenceLibrary]);

  const chatMentionItems = useMemo(() => {
    if (workspace.project === null || workspace.activePack === null) {
      return [];
    }

    return ProjectMentionRegistryFactory.create(workspace.project).list({ projectId: workspace.project.id, packId: workspace.activePack.id });
  }, [workspace.activePack, workspace.project]);

  const agentResourcesRef = useRef(agentResources);
  agentResourcesRef.current = agentResources;

  useEffect(() => {
    setSelectionExport(null);
  }, [editorSession]);

  const agentFollow = useAgentFollow({ workspaceRef, showCanvas });

  usePiModelListFreshness(piRuntime.providerRegistry);

  const { chatRunner, mcpServer, inquiries, vectorizer } = useAgentRuntimes({
    bridge,
    piRuntime,
    homeService,
    mcpServices,
    editorSessionRef,
    workspaceRef,
    selectedLayerIdsRef,
    agentResourcesRef,
    scopedChatStoreRef,
    workspaceFilesRef,
    onAgentFocus: agentFollow.onAgentFocus,
    editLock,
    showProject: showProjectFileOpened,
    activePackId,
    selectPack: (packId) => workspaceSelectPack(packId as PackId),
  });

  agentFollow.mcpServerRef.current = mcpServer;
  const agentSetup = useAgentSetupStatus(piRuntime.providerRegistry, homeService.agentLibrary, mcpServer);
  const railMode = useSideRailMode();

  useProjectMcpActivation({ mcpServices, mcpConfiguration, project: workspace.project, libraryRevision, onSnapshot: setMcpSnapshot });

  const reconnectMcp = useCallback((serverId: string) => void mcpServices.runtime.reconnect(serverId), [mcpServices]);

  const {
    saveAsCurrentDocument,
    openSelectionExport,
    openDocumentExport,
    exportSelectedAsset,
    exportCurrentDocument,
    showImportSummary,
  } = useAppShellDocumentActions(editorSession, editorSessionRef, homeService, t, setSelectionExport, selectedLayerIds);

  let inspectorSession: typeof editorSession = null;

  if (
    editorSession !== null
    && workspace.project !== null
    && workspace.selection.activeFrameId !== null
    && (editorSession.documentId as string) === (workspace.selection.activeFrameId as string)
    && workspace.project.frames.some((frame) => frame.id === workspace.selection.activeFrameId)
  ) {
    inspectorSession = editorSession;
  }

  const navigateWorkspaceFrames = useCallback((direction: "previous" | "next"): Promise<void> => {
    const order = workspace.activePack?.frameOrder ?? [];

    if (order.length === 0) {
      return Promise.resolve();
    }

    const index = order.findIndex((idValue) => idValue === workspace.selection.activeFrameId);
    const next = order[(index + (direction === "next" ? 1 : -1) + order.length) % order.length];

    if (next !== undefined && next !== workspace.selection.activeFrameId) {
      selectFrame(next);
    }

    return Promise.resolve();
  }, [selectFrame, workspace]);

  const createNewDocument = (settings: NewDocumentSettings): void => {
    setNewDocumentOpen(false);
    const session = homeService.workflows.createNewDocument(settings, null);
    void showEditor(session);
  };

  const handleDrop = useWorkspaceDrop({
    activeSection,
    addChatFiles: bridge.readDroppedChatAttachment === undefined ? null : chatAttachmentFiles.addDroppedFiles,
    addProjectFiles: workspaceFiles.addDropped,
    canvasHandleRef,
    importDropped: frameImport.importDropped,
    homeService,
    activeProjectFile,
    editorSession,
    showImportSummary,
    showEditor,
    showProjectFileStateless,
    t,
  });

  useNativeOpenAndDropListeners(bridge, handleDrop, homeService, t, showEditorRef);
  useProjectCloseFlush(bridge, homeService.projectFiles);
  useAppUpdateInstallGuard(requestTransition, homeService.projectFiles);

  const editorCommands = useEditorCommandBus({
    session: editorSession,
    canvasHandleRef,
    leaveEditor,
    openProjectSettings,
    navigateDocument: navigateWorkspaceFrames,
    saveAs: saveAsCurrentDocument,
    exportDocument: exportCurrentDocument,
    toggleFullView: fullView.toggle,
  });

  const saveWorkspaceProject = useWorkspaceProjectSave(homeService, t);

  const updateActiveProject = useCallback((project: ProjectFile): void => {
    setActiveProjectFile({ project, path: homeService.projectFiles.canonicalPath() });
  }, [homeService, setActiveProjectFile]);

  const inspectorSurface = (
    <EditorInspectorSurface
      panel={navigation.rightPanel}
      inspector={{
        onExportSelection: openSelectionExport,
        onExportFrame: () => openDocumentExport(workspace.activeFrame),
        selectedIds: selectedLayerIds,
        session: inspectorSession,
        projectFiles: homeService.projectFiles,
        activePack: workspace.activePack,
        activeFrame: workspace.activeFrame,
        onWorkspaceChanged: workspace.refresh,
        onOpenProjectSettings: openProjectSettings,
      }}
      archivedChats={{
        store: scopedChatStore,
        projectId: workspace.project?.id ?? null,
        packId: workspace.activePack?.id ?? null,
        revision: chatSessionsRevision,
        onRestored: markRestored,
        onClose: showInspector,
      }}
    />
  );

  const vectorize = useVectorizeEntry({
    vectorizer,
    layerEditing: layerEditingMenu,
    activeFrameId: workspace.selection.activeFrameId,
    showCanvas,
    selectFrame,
    draft: workspaceFiles.draft,
    onChanged: workspace.refresh,
  });

  const filesPage = useFilesPage({
    workspaceFiles,
    project: workspace.project,
    activeFrameId: workspace.selection.activeFrameId,
    importFile: frameImport.importFile,
    showCanvas,
    projectFiles: homeService.projectFiles,
    ...(vectorize.openFile === undefined ? {} : { onVectorize: vectorize.openFile }),
  });

  const projectReady = workspace.project !== null && agentResources !== null && mcpConfiguration !== null && referenceLibrary !== null;

  const workspaceTabs: EditorWorkspaceSlot = {
    view: navigation.view,
    onViewChange: navigation.showView,
    status: agentSetup,
    rail: railMode,
    pages: {
      files: filesPage,
      project: workspace.project !== null && referenceLibrary !== null && (
        <ProjectSettingsPage
          projectFile={workspace.project}
          projectFiles={homeService.projectFiles}
          referenceLibrary={referenceLibrary}
          readClipboardImage={() => bridge.readClipboardImage()}
          onProjectChange={updateActiveProject}
        />
      ),
      agent: projectReady && (
        <ProjectAgentPage projectId={workspace.project.id} resourcesService={agentResources} mcpService={mcpConfiguration} mcpRuntime={mcpSnapshot} onReconnectMcp={reconnectMcp} />
      ),
      providers: <ProvidersPage authPort={piRuntime.authPort} providerRegistry={piRuntime.providerRegistry} />,
      mcp: <McpServerPage browser={bridge} controller={mcpServer} />,
      settings: <SettingsPage bridge={bridge} providerRegistry={piRuntime.providerRegistry} />,
      about: <AboutPage bridge={bridge} providerRegistry={piRuntime.providerRegistry} appVersion={appInfo.version} />,
    },
  };

  let content: ReactNode;

  if (activeSection === "editor" && workspace.project !== null && (workspace.activeFrame === null || editorSession === null || editorCommands === null)) {
    content = (
      <WorkspaceEmptyShell
        bridge={bridge}
        platform={appInfo.platform}
        workspace={workspace}
        agentCues={agentFollow.cues}
        canSave={workspace.revision !== homeService.projectFiles.persistedRevision}
        drawing={drawing}
        inspector={inspectorSurface}
        workspaceTabs={workspaceTabs}
        pendingTransition={pendingTransition}
        onFrameCreated={() => undefined}
        onHome={() => leaveEditor()}
        onProject={openProjectSettings}
        onSelectPack={selectPack}
        onSelectFrame={selectFrame}
        onSelectionChange={setSelectedLayerIds}
        onSave={() => void saveWorkspaceProject()}
        onCancelTransition={cancelPendingTransition}
        onDiscardTransition={() => void resolvePendingTransition("discard")}
        onSaveTransition={() => void resolvePendingTransition("save")}
      />
    );
  } else if (activeSection === "editor" && workspace.project !== null && editorSession !== null && editorCommands !== null) {
    content = (
      <>
        <EditorShell
          bridge={bridge}
          commands={editorCommands}
          drawing={drawing}
          fullView={fullView.store}
          workspace={workspaceTabs}
          platform={appInfo.platform}
          onFilesDrop={(inputs, position) => void handleDrop(inputs, position)}
          onChatFilesDrop={(files) => void chatAttachmentFiles.addFiles(files)}
          session={editorSession}
          onLayoutReady={screen.markEditorLayoutReady}
          persistenceStatus={workspace.persistenceStatus}
          missingFiles={missingFiles}
          {...(workspace.activeFrame === null ? {} : { activeFrameName: workspace.activeFrame.name })}
          {...(workspace.activePack === null ? {} : { activePackName: workspace.activePack.name })}
          slots={{
            help: <WelcomeTourButton />,
            strips: panelStrips,
            projectSwitcher: (
              <ProjectSwitcher
                service={homeService}
                onOpenProjectSettings={() => void editorCommands.execute("project")}
                onCloseProject={leaveEditor}
                onProjectFileOpened={showProjectFileOpened}
              />
            ),
            layers: (
              <WorkspaceSidebar
                project={workspace.project}
                projectFiles={homeService.projectFiles}
                selection={workspace.selection}
                liveFrameId={liveFrameId}
                selectedLayerIds={selectedLayerIds}
                onSelectPack={selectPack}
                onSelectFrame={selectFrame}
                onSelectionChange={setSelectedLayerIds}
                onExportSelection={openSelectionExport}
                layerEditing={vectorize.layerEditing}
                onImportSvg={frameImport.importFromPicker}
                onPasteImage={(frameId) => void frameImport.pasteImage(frameId)}
                onChanged={workspace.refresh}
                onFocusFrame={(frameId) => {
                  selectFrame(frameId);
                  canvasHandleRef.current?.focusFrame(frameId);
                }}
                onPackDeleted={(info) => {
                  void scopedChatStore.archivePackChats(info);
                }}
              />
            ),
            drawing: (
              <DrawingSidebar
                drawing={drawing}
                frame={workspace.activeFrame}
                liveFrameId={liveFrameId}
                projectFiles={homeService.projectFiles}
                onChanged={workspace.refresh}
              />
            ),
            preview: (
              <PackCanvas
                ref={canvasHandleRef}
                drawing={drawing}
                fullView={fullView}
                projectFiles={homeService.projectFiles}
                project={workspace.project}
                selection={workspace.selection}
                agentCues={agentFollow.cues}
                selectedLayerIds={selectedLayerIds}
                liveFrameId={liveFrameId}
                onSelectFrame={selectFrame}
                onSelectLayers={setSelectedLayerIds}
                onEmptyClick={() => setSelectedLayerIds([])}
              />
            ),
            chat: workspace.activePack === null ? null : (
              <ChatReferenceImageContext.Provider value={resolveReferenceImage}>
                <ChatFilePicturesContext.Provider value={chatFilePictures}>
                  <PackChatPanel
                    key={workspace.project.id}
                    projectId={workspace.project.id}
                    packId={workspace.activePack.id}
                    packName={workspace.activePack.name}
                    mentionItems={chatMentionItems}
                    store={scopedChatStore}
                    runner={chatRunner}
                    inquiries={inquiries}
                    providerRegistry={piRuntime.providerRegistry}
                    onOpenAiSettings={openAgentSettings}
                    onOpenArchivedChats={openArchivedChats}
                    onOpenMcpSettings={openMcpSettings}
                    restoredChatToken={restoredChatToken}
                    readClipboardImage={() => bridge.readClipboardImage()}
                    onUndo={() => {
                      if (editLock.state().locked) {
                        notify(t("editor:editLock.agentHint"));

                        return;
                      }

                      try {
                        homeService.projectFiles.coordinator()?.undo();
                      } catch {
                      }
                    }}
                    onRegisterStop={(stop) => {
                      generationStopRef.current = stop;
                    }}
                    onRegisterAttachmentDrop={chatAttachmentFiles.registerDrop}
                    onRegisterComposerDraft={workspaceFiles.registerComposerDraft}
                    projectFiles={workspaceFiles.sink}
                    pickChatAttachments={chatAttachmentFiles.pick}
                    mcpServer={mcpServer}
                    follow={agentFollow.control}
                    onActiveChatChange={agentFollow.setActiveChatId}
                  />
                </ChatFilePicturesContext.Provider>
              </ChatReferenceImageContext.Provider>
            ),
            inspector: inspectorSurface,
          }}
        />
        {selectionExport !== null && (
          <SelectionExportDialog
            request={selectionExport}
            onCancel={() => setSelectionExport(null)}
            onExport={exportSelectedAsset}
          />
        )}
        {pendingTransition !== null && (
          <AppShellCloseDialog
            onCancel={cancelPendingTransition}
            onDiscard={() => void resolvePendingTransition("discard")}
            onSave={() => void resolvePendingTransition("save")}
          />
        )}
        {newDocumentOpen && (
          <NewDocumentDialog
            project={null}
            onCancel={() => setNewDocumentOpen(false)}
            onCreate={createNewDocument}
          />
        )}
      </>
    );
  } else {
    const homeSurface = activeSection === "home";

    content = (
      <div
        className="flex h-dvh flex-col"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          void BrowserFileDropReader.read(event.dataTransfer.files).then(handleDrop);
        }}
      >
        <HomeTitleBar
          bridge={bridge}
          platform={appInfo.platform}
          version={appInfo.version}
          onOpenErrorLog={() => setErrorLogOpen(true)}
        />
        <div className="flex min-h-0 flex-1">
          <main
            className={cn("min-w-0 flex-1 overflow-hidden", homeSurface ? "min-h-0" : "flex items-center justify-center p-6")}
          >
            <AppShellMainContent
              homeService={homeService}
              bridge={bridge}
              piRuntime={piRuntime}
              mcpServer={mcpServer}
              agentSetup={agentSetup}
              railMode={railMode}
              librarySkills={librarySkills}
              libraryMcp={libraryMcp}
              onProjectFileOpened={(outcome) => showProjectFileOpened(outcome)}
            />
          </main>
        </div>
        {pendingTransition !== null && (
          <AppShellCloseDialog
            onCancel={cancelPendingTransition}
            onDiscard={() => void resolvePendingTransition("discard")}
            onSave={() => void resolvePendingTransition("save")}
          />
        )}
        {newDocumentOpen && (
          <NewDocumentDialog
            project={null}
            onCancel={() => setNewDocumentOpen(false)}
            onCreate={createNewDocument}
          />
        )}
        {errorLogOpen && (
          <LogViewerDialog
            bridge={bridge}
            providerRegistry={piRuntime.providerRegistry}
            onClose={() => setErrorLogOpen(false)}
          />
        )}
      </div>
    );
  }

  return (
    <EditLockProvider lock={editLock}>
      {content}
      {vectorize.dialog}
      <ScreenCurtain visible={screen.curtainVisible} />
      <WindowResizeGrips bridge={bridge} platform={appInfo.platform} />
    </EditLockProvider>
  );
}
