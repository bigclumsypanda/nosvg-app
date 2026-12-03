import { useCallback, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";

import type { ScopedAgentRunContext } from "@/Application/Agents/Interfaces/ScopedAgentRunContext";
import { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import { AgentRunScopeModel } from "@/Application/Agents/Models/AgentRunScope";
import { ExperimentalAgentFeatures } from "@/Application/Agents/Models/ExperimentalAgentFeatures";
import { VECTORIZATION_TOOL_CONFIG } from "@/Application/Agents/Vectorization/Config/VectorizationToolConfig";
import type { VectorizationDialogScope } from "@/Application/Agents/Vectorization/Interfaces/VectorizationDialogScope";
import { TraceSessionStore } from "@/Application/Agents/Vectorization/Models/TraceSessionStore";
import { VectorizationToolFactory } from "@/Application/Agents/Vectorization/Tools/VectorizationToolFactory";
import { SvgIngestServiceFactory } from "@/Application/Documents/Sanitize/SvgIngestServiceFactory";
import { McpToolAdapter } from "@/Application/Mcp/Models/McpToolAdapter";
import { McpProjectFileStoreAdapter } from "@/Application/McpServer/Models/McpProjectFileStoreAdapter";
import { DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE } from "@/Application/Preferences/Config/AgentNotificationsPreferenceConfig";
import { ExperimentalFeatureGate } from "@/Application/Preferences/Models/ExperimentalFeatureGate";
import { CompletionChimePlayer } from "@/Views/Lib/Audio/CompletionChimePlayer";
import { McpProjectLifecycleAdapter } from "@/Views/Models/Chat/McpServer/McpProjectLifecycleAdapter";
import { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { McpServerToolSetProvider } from "@/Views/Models/Chat/McpServer/McpServerToolSetProvider";
import { ProjectMcpAccessFactory } from "@/Views/Models/Chat/McpServer/ProjectMcpAccessFactory";
import { AgentCompletionNotifyingRunner } from "@/Views/Models/Chat/Runtime/AgentCompletionNotifyingRunner";
import { createDocumentAgentRuntime } from "@/Views/Models/Chat/Runtime/DocumentAgentRuntime";
import { EditLockingAgentRunner } from "@/Views/Models/Chat/Runtime/EditLockingAgentRunner";
import type { AgentCompletion } from "@/Views/Models/Chat/Runtime/Interfaces/AgentCompletionAnnouncer";
import { ScopedRunContextFactory } from "@/Views/Models/Chat/Runtime/ScopedRunContextFactory";
import { useExperimentalFeatures } from "@/Views/Providers/Experimental/experimental-features-context";
import { usePreferences } from "@/Views/Providers/Preferences/preferences-context";

import type { AgentRuntimes } from "./Interfaces/AgentRuntimes";
import type { AgentRuntimesInput } from "./Interfaces/AgentRuntimesInput";

export function useAgentRuntimes(input: AgentRuntimesInput): AgentRuntimes
{
  const {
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
    onAgentFocus,
    editLock,
    showProject,
    activePackId,
    selectPack,
  } = input;

  const preferences = usePreferences();
  const { t } = useTranslation("settings");
  const experimentStore = useExperimentalFeatures();
  const experiments = useMemo(() => new ExperimentalAgentFeatures(experimentStore?.gate ?? ExperimentalFeatureGate.defaults()), [experimentStore]);
  const vectorization = useMemo(() => ({ engine: bridge, sessions: new TraceSessionStore(), ingest: SvgIngestServiceFactory.create(bridge) }), [bridge]);

  const agentPack = useRef<string | null>(null);
  const selectPackRef = useRef(selectPack);
  selectPackRef.current = selectPack;

  useEffect(() => {
    agentPack.current = null;
  }, [activePackId]);

  const shared = useMemo(() => ({
    getSession: () => editorSessionRef.current,
    getSelectedLayerIds: () => selectedLayerIdsRef.current,
    getProjectAgentResources: (projectId: string) => agentResourcesRef.current?.runtimeResources(projectId) ?? Promise.resolve(null),
    getProjectFileTools: () => workspaceFilesRef.current.toolDependencies(),
    experiments,
    vectorization,
    getScopedRunContext: (): ScopedAgentRunContext | null => {
      const { project, activePack } = workspaceRef.current;

      if (project === null || activePack === null) {
        return null;
      }

      const switched = agentPack.current;
      const packId = switched !== null && project.packs.some((pack) => pack.id === switched) ? switched : activePack.id;

      return ScopedRunContextFactory.create({ project, packId, coordinator: () => homeService.projectFiles.coordinator() });
    },
    switchPack: (packId: string): void => {
      agentPack.current = packId;
      selectPackRef.current(packId);
    },
  }), [agentResourcesRef, editorSessionRef, experiments, homeService, selectedLayerIdsRef, vectorization, workspaceFilesRef, workspaceRef]);

  useEffect(() => {
    mcpServices.runtime.useProject((projectId) => {
      const files = workspaceFilesRef.current;

      return ProjectMcpAccessFactory.create({
        projectId,
        service: files.service,
        files: files.toolDependencies(),
        transcoder: files.transcoder,
        renderer: bridge,
        context: () => shared.getScopedRunContext(),
      });
    });

    return () => mcpServices.runtime.useProject(null);
  }, [bridge, mcpServices, shared, workspaceFilesRef]);

  const chime = useMemo(() => CompletionChimePlayer.create(), []);
  const inquiries = useMemo(() => new AgentInquiries(), []);

  useEffect(() => chime.unlockOnGesture(), [chime]);

  const chatRunner = useMemo(() => {
    const inner = createDocumentAgentRuntime({
      ...shared,
      bridge,
      piModelRuntime: piRuntime.modelRuntime,
      referencePins: {
        get: async (scope, chatId) => (await scopedChatStoreRef.current.getSession(scope, chatId))?.referencesPinned ?? null,
        set: async (scope, chatId, advertised) => {
          await scopedChatStoreRef.current.setReferencesPinned(scope, chatId, advertised);
        },
      },
      getProjectMcpTools: async (projectId) => {
        await mcpServices.runtime.recover(projectId);

        if (mcpServices.runtime.snapshot().projectId !== projectId) {
          return [];
        }

        return McpToolAdapter.toAgentTools(mcpServices.runtime.bindings(), () => mcpServices.runtime.bindings());
      },
      onAgentFocus,
      loadChatAttachmentSource: (chatId, attachmentId) => scopedChatStoreRef.current.attachmentSources.load(chatId, attachmentId),
      inquiries,
    });

    return new AgentCompletionNotifyingRunner({
      inner: new EditLockingAgentRunner(inner, editLock),
      announcer: {
        announce: async (completion: AgentCompletion): Promise<void> => {
          const settings = await preferences.getAgentNotifications().catch(() => DEFAULT_AGENT_NOTIFICATIONS_PREFERENCE);

          if (!settings.enabled) {
            return;
          }

          if (settings.sound) {
            chime.play(completion.kind);
          }

          if (!settings.system) {
            return;
          }

          const windowFocused = await bridge.isWindowFocused().catch(() => false);

          if (windowFocused) {
            return;
          }

          const granted = await bridge.ensureSystemNotificationPermission().catch(() => false);

          if (!granted) {
            return;
          }

          await bridge.showSystemNotification({
            title: t(completion.kind === "finished" ? "notifications.doneTitle" : "notifications.errorTitle"),
            body: completion.kind === "finished" ? t("notifications.doneBody") : t("notifications.errorBody", { message: completion.message ?? t("notifications.unknownError") }),
          }).catch(() => undefined);
        },
      },
    });
  }, [bridge, chime, editLock, inquiries, mcpServices, onAgentFocus, piRuntime.modelRuntime, preferences, scopedChatStoreRef, shared, t]);

  const showProjectRef = useRef(showProject);

  showProjectRef.current = showProject;

  const mcpServer = useMemo(() => {
    const toolSets: McpServerToolSetProvider = new McpServerToolSetProvider({
      ...shared,
      renderer: bridge,
      projectServers: (): string | null => controller.projectTools.instructions(),
      getProjectFileStore: () => {
        const service = workspaceFilesRef.current.service;

        return service === null ? null : new McpProjectFileStoreAdapter(service);
      },
      lifecycle: new McpProjectLifecycleAdapter({ home: homeService, port: bridge, show: (opened) => showProjectRef.current(opened) }),
      isOpening: () => homeService.opening.isOpening(homeService.projectFiles.current()?.id ?? null, workspaceRef.current.project?.id ?? null),
    });

    const controller: McpServerController = new McpServerController({
      host: bridge,
      preferences,
      toolSets,
      onAgentFocus,
      experiments,
      projectMcp: mcpServices.runtime,
      currentProjectId: () => shared.getScopedRunContext()?.projectId ?? shared.getSession()?.metadata.project?.id ?? null,
      editLock,
    });

    return controller;
  }, [bridge, editLock, experiments, homeService, mcpServices, onAgentFocus, preferences, shared, workspaceFilesRef, workspaceRef]);

  useEffect(() => {
    void mcpServer.initialize().catch((error: unknown) => {
      console.warn("[nosvg] MCP server host unavailable", error);
    });

    return () => mcpServer.dispose();
  }, [mcpServer]);

  useEffect(() => experimentStore?.subscribe(() => void mcpServer.refreshInstructions()), [experimentStore, mcpServer]);

  const vectorizer = useCallback((): VectorizationDialogScope | null => {
    const context = shared.getScopedRunContext();

    if (context === null) {
      return null;
    }

    const scope = AgentRunScopeModel.capture({ projectId: context.projectId, packId: context.packId, chatId: VECTORIZATION_TOOL_CONFIG.dialogContextKey, projectRevision: context.projectRevision });
    const projectFiles = workspaceFilesRef.current.toolDependencies();

    const tools = VectorizationToolFactory.toolContext({ context, scope, renderer: bridge, ...(projectFiles === null ? {} : { projectFiles }) }, vectorization);

    const isCurrent = (): boolean => {
      const live = shared.getScopedRunContext();

      return live !== null && live.projectId === scope.projectId && live.packId === scope.packId;
    };

    return { context: tools, isCurrent };
  }, [bridge, shared, vectorization, workspaceFilesRef]);

  return { chatRunner, mcpServer, inquiries, vectorizer };
}
