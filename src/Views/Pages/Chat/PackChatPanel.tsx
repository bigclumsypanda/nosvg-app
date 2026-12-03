import { AssistantRuntimeProvider, ThreadListPrimitive, useAui, useAuiState } from "@assistant-ui/react";
import { Archive, PanelLeftClose, PanelLeftOpen, Settings2, SquarePen } from "lucide-react";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PanelImperativeHandle } from "react-resizable-panels";

import type { AgentInquiries } from "@/Application/Agents/Models/AgentInquiries";
import { CapabilityPolicy } from "@/Application/Agents/Models/CapabilityPolicy";
import type { ChatAttachmentRef } from "@/Application/Chat/Interfaces/ChatAttachmentRef";
import type { ChatScope } from "@/Application/Chat/Interfaces/ChatScope";
import type { ChatSelectionUpdate } from "@/Application/Chat/Interfaces/ChatSelectionUpdate";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import type { MentionItem } from "@/Application/Chat/Mentions/Interfaces/MentionItem";
import { MentionDirectiveCodec } from "@/Application/Chat/Mentions/Models/MentionDirectiveCodec";
import type { ComposerDraftPart } from "@/Application/Chat/Mentions/Types/ComposerDraftPart";
import { PiChatModelLister } from "@/Application/Chat/Models/PiChatModelLister";
import type { ScopedChatStore } from "@/Application/Chat/Persistence/ScopedChatStore";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";
import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { WorkspaceFileSink } from "@/Application/Projects/Files/Interfaces/WorkspaceFileSink";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { AgentFollowModeButton } from "@/Views/Components/Chat/AgentFollowModeButton";
import { ImageLightbox } from "@/Views/Components/Chat/ImageLightbox";
import { McpModeToggleButton } from "@/Views/Components/Chat/McpModeToggleButton";
import { Button } from "@/Views/Components/Ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/Views/Components/Ui/resizable";
import type { ModelOption } from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { AgentInquiryPanel } from "@/Views/Containers/Chat/AgentInquiryPanel";
import { AssistantChatComposer } from "@/Views/Containers/Chat/AssistantChatComposer";
import { AssistantChatThreadSidebar } from "@/Views/Containers/Chat/AssistantChatThreadSidebar";
import { AssistantChatTranscript } from "@/Views/Containers/Chat/AssistantChatTranscript";
import { DocumentChatLiveRegion } from "@/Views/Containers/Chat/DocumentChatLiveRegion";
import { McpServerPanel } from "@/Views/Containers/Chat/McpServerPanel";
import { useMcpServerSnapshot } from "@/Views/Hooks/Chat/useMcpServerSnapshot";
import { useScopedChatRuntime } from "@/Views/Hooks/Chat/useScopedChatRuntime";
import { DOCUMENT_CHAT_MODEL_ID_SEPARATOR } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatModelConfig";
import { DocumentChatModelOptionsMapper } from "@/Views/Models/Chat/AssistantUi/Runtime/DocumentChatModelOptionsMapper";
import type { AgentFollowControl } from "@/Views/Models/Chat/Interfaces/AgentFollowControl";
import type { ChatTurnRunner } from "@/Views/Models/Chat/Interfaces/ChatTurnRunner";
import type { McpServerController } from "@/Views/Models/Chat/McpServer/McpServerController";
import { PACK_CHAT_DRAWER_TRANSITION_MS, PACK_CHAT_PANEL_SIZES, PACK_CHAT_SIDEBAR_OVERLAY_BELOW_WIDTH } from "@/Views/Pages/Chat/Config/PackChatPanelConfig";

export interface PackChatPanelProps
{
  readonly projectId: string;
  readonly packId: string;
  readonly packName: string;
  readonly mentionItems: readonly MentionItem[];
  readonly store: ScopedChatStore;
  readonly runner: ChatTurnRunner;
  readonly inquiries?: AgentInquiries;
  readonly providerRegistry: PiProviderRegistry;
  readonly onOpenAiSettings: () => void;
  readonly onOpenArchivedChats: () => void;
  readonly restoredChatToken?: number;
  readonly onUndo: () => void;
  readonly readClipboardImage?: () => Promise<ClipboardImage | null>;
  readonly onRegisterStop?: (stop: (() => Promise<void>) | null) => void;
  readonly onRegisterAttachmentDrop?: (add: ((files: readonly File[]) => Promise<void>) | null) => void;
  readonly onRegisterComposerDraft?: (insert: ((parts: readonly ComposerDraftPart[]) => void) | null) => void;
  readonly projectFiles?: () => WorkspaceFileSink | null;
  readonly pickChatAttachments?: () => Promise<readonly File[] | null>;
  readonly mcpServer: McpServerController;
  readonly onOpenMcpSettings: () => void;
  readonly follow?: AgentFollowControl;
  readonly onActiveChatChange?: (chatId: string | null) => void;
}

export function PackChatPanel(properties: PackChatPanelProps)
{
  const { projectId, packId } = properties;
  const packRef = useRef(packId);
  packRef.current = packId;

  const scope: ChatScope = useMemo(() => ({
    projectId,
    get packId(): string
    {
      return packRef.current;
    },
  }), [projectId]);

  const scopeKey = scope.projectId;

  return <PackChatPanelBody {...properties} scope={scope} scopeKey={scopeKey} />;
}

function PackChatPanelBody(properties: PackChatPanelProps & { readonly scope: ChatScope; readonly scopeKey: string })
{
  const {
    store,
    runner,
    providerRegistry,
    onOpenAiSettings,
    onOpenArchivedChats,
    onUndo,
    readClipboardImage,
    onRegisterStop,
    onRegisterAttachmentDrop,
    onRegisterComposerDraft,
    pickChatAttachments,
    restoredChatToken,
    scope,
    scopeKey,
    mcpServer,
    onOpenMcpSettings,
    follow,
    onActiveChatChange,
  } = properties;

  const mcpModeActive = useMcpServerSnapshot(mcpServer).modeActive;
  const { t } = useTranslation("editor");
  const [models, setModels] = useState<readonly ResolvedChatModel[]>([]);
  const [lightboxAttachment, setLightboxAttachment] = useState<ChatAttachmentRef | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarAnimating, setSidebarAnimating] = useState(false);
  const sidebarPanelRef = useRef<PanelImperativeHandle | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [panelWidth, setPanelWidth] = useState<number | null>(null);
  const overlaySidebar = panelWidth !== null && panelWidth < PACK_CHAT_SIDEBAR_OVERLAY_BELOW_WIDTH;
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [drawerEntered, setDrawerEntered] = useState(false);
  const drawerMounted = overlaySidebar && drawerVisible;

  useEffect(() => {
    if (!overlaySidebar) {
      setDrawerVisible(false);
      setDrawerEntered(false);

      return;
    }

    if (sidebarOpen) {
      setDrawerVisible(true);
      let second = 0;

      const first = window.requestAnimationFrame(() => {
        second = window.requestAnimationFrame(() => setDrawerEntered(true));
      });

      return () => {
        window.cancelAnimationFrame(first);
        window.cancelAnimationFrame(second);
      };
    }

    setDrawerEntered(false);
    const timer = window.setTimeout(() => setDrawerVisible(false), PACK_CHAT_DRAWER_TRANSITION_MS);

    return () => window.clearTimeout(timer);
  }, [overlaySidebar, sidebarOpen]);

  const changeSidebarOpen = useCallback((open: boolean): void => {
    setSidebarAnimating(true);
    setSidebarOpen(open);
  }, []);

  useEffect(() => {
    const element = containerRef.current;

    if (element === null || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry === undefined) {
        return;
      }

      const next = Math.round(entry.contentRect.width);
      setPanelWidth((current) => current === next ? current : next);
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!overlaySidebar || !sidebarOpen) {
      return;
    }

    const onKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (!event.defaultPrevented && event.key === "Escape") {
        changeSidebarOpen(false);
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => window.removeEventListener("keydown", onKeyDown);
  }, [overlaySidebar, sidebarOpen, changeSidebarOpen]);

  useEffect(() => {
    if (!sidebarAnimating) {
      return;
    }

    const timer = window.setTimeout(() => setSidebarAnimating(false), 180);

    return () => window.clearTimeout(timer);
  }, [sidebarAnimating]);

  useEffect(() => {
    const panel = sidebarPanelRef.current;

    if (panel === null) {
      return;
    }

    // Keep the sidebar panel mounted: remounting at the overlay threshold races panel registration and crashes in expand().
    if (overlaySidebar || !sidebarOpen) {
      panel.collapse();
    } else {
      panel.expand();
    }
  }, [sidebarOpen, overlaySidebar]);

  useEffect(() => {
    let disposed = false;

    const load = (): void => {
      void PiChatModelLister.list(providerRegistry).then((list) => {
        if (!disposed) {
          setModels(list);
        }
      });
    };

    load();
    const unsubscribe = providerRegistry.subscribe(load);

    return () => {
      disposed = true;
      unsubscribe();
    };
  }, [providerRegistry]);

  useEffect(() => {
    runner.switchContext(null);
  }, [runner, scopeKey]);

  const labelForEffort = useCallback((effort: ReasoningEffort): string => t(`chat.reasoning${effort.charAt(0).toUpperCase()}${effort.slice(1)}`), [t]);
  const modelOptions = useMemo(() => DocumentChatModelOptionsMapper.toOptions(models, labelForEffort), [labelForEffort, models]);
  const defaultTitlePrefix = t("chat.defaultTitle");

  const runtime = useScopedChatRuntime({
    store,
    scope,
    defaultTitlePrefix,
    packName: properties.packName,
    runner,
    ...(properties.projectFiles === undefined ? {} : { projectFiles: properties.projectFiles }),
  });

  const agentConfigured = models.length > 0;

  return (
    <AssistantRuntimeProvider runtime={runtime} key={scopeKey}>
      <PackChatRuntimeBridge
        {...(onRegisterStop === undefined ? {} : { onRegisterStop })}
        {...(onRegisterAttachmentDrop === undefined ? {} : { onRegisterAttachmentDrop })}
        {...(onRegisterComposerDraft === undefined ? {} : { onRegisterComposerDraft })}
        {...(restoredChatToken === undefined ? {} : { restoredChatToken })}
        {...(onActiveChatChange === undefined ? {} : { onActiveChatChange })}
      />
      {mcpModeActive && <McpServerPanel controller={mcpServer} onUndo={onUndo} onOpenSettings={onOpenMcpSettings} {...(follow === undefined ? {} : { follow })} />}
      <div ref={containerRef} className={mcpModeActive ? "hidden" : "relative flex h-full min-h-0"} data-testid="pack-chat-panel">
        <ResizablePanelGroup
          className={`min-h-0 ${sidebarAnimating ? "[&>[data-panel]]:transition-[flex-grow,flex-basis] [&>[data-panel]]:duration-150 [&>[data-panel]]:ease-out" : ""}`}
          id="pack-chat"
          orientation="horizontal"
          resizeTargetMinimumSize={{ coarse: 28, fine: 18 }}
        >
          <ResizablePanel
            collapsedSize={0}
            collapsible
            defaultSize={PACK_CHAT_PANEL_SIZES.sidebarDefault}
            groupResizeBehavior="preserve-pixel-size"
            id="chat-sidebar"
            maxSize={PACK_CHAT_PANEL_SIZES.sidebarMax}
            minSize={PACK_CHAT_PANEL_SIZES.sidebarMin}
            panelRef={sidebarPanelRef}
          >
            <div className="contents" data-testid="chat-sidebar-inline" {...(overlaySidebar ? { inert: true, "aria-hidden": true } : {})}>
              <AssistantChatThreadSidebar />
            </div>
          </ResizablePanel>
          {!overlaySidebar && sidebarOpen && <ResizableHandle aria-label={t("layout.chatSidebarSeparator")} />}
          <ResizablePanel id="chat-thread" minSize={PACK_CHAT_PANEL_SIZES.threadMin}>
            <div className="flex h-full min-h-0 min-w-0 flex-col">
              <PackChatHeader
                sidebarOpen={sidebarOpen}
                onSidebarOpenChange={changeSidebarOpen}
                onOpenAiSettings={onOpenAiSettings}
                onOpenArchivedChats={onOpenArchivedChats}
                onEnterMcpMode={() => mcpServer.setModeActive(true)}
                {...(follow === undefined ? {} : { follow })}
              />
              {!agentConfigured && (
                <div className="flex shrink-0 items-center gap-2 border-b px-3 py-1.5 text-xs" role="status" data-testid="chat-agent-unconfigured">
                  <p className="text-muted-foreground">{t("chat.agentNotConfigured")}</p>
                  <Button type="button" variant="outline" size="sm" onClick={onOpenAiSettings} className="h-auto py-0.5">
                    {t("chat.openAgentSettings")}
                  </Button>
                </div>
              )}
              <AssistantChatTranscript
                onOpenImage={setLightboxAttachment}
                onUndo={onUndo}
                composer={
                  <>
                    {properties.inquiries !== undefined && <AgentInquiryPanel inquiries={properties.inquiries} />}
                    <PackChatComposerSlot
                      scope={scope}
                      store={store}
                      models={models}
                      modelOptions={modelOptions}
                      mentionItems={properties.mentionItems}
                      readClipboardImage={readClipboardImage}
                      pickChatAttachments={pickChatAttachments}
                    />
                  </>
                }
              />
              <DocumentChatLiveRegion />
              <ImageLightbox attachment={lightboxAttachment} onClose={() => setLightboxAttachment(null)} />
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
        {drawerMounted && (
          <>
            <button
              type="button"
              aria-label={t("chat.hideChatHistory")}
              onClick={() => changeSidebarOpen(false)}
              tabIndex={drawerEntered ? 0 : -1}
              className={`absolute inset-0 z-20 cursor-default bg-black/30 transition-opacity duration-200 ${drawerEntered ? "opacity-100" : "pointer-events-none opacity-0"}`}
              data-testid="chat-sidebar-backdrop"
            />
            <div
              inert={!drawerEntered}
              className={`absolute inset-y-0 left-0 z-30 flex w-72 max-w-[85%] flex-col border-r bg-background shadow-xl transition-transform duration-200 ease-out ${
                drawerEntered ? "translate-x-0" : "-translate-x-full"
              }`}
              data-testid="chat-sidebar-drawer"
            >
              <AssistantChatThreadSidebar />
            </div>
          </>
        )}
      </div>
    </AssistantRuntimeProvider>
  );
}

function PackChatHeader(properties: {
  readonly sidebarOpen: boolean;
  readonly onSidebarOpenChange: (open: boolean) => void;
  readonly onOpenAiSettings: () => void;
  readonly onOpenArchivedChats: () => void;
  readonly onEnterMcpMode: () => void;
  readonly follow?: AgentFollowControl;
})
{
  const { t } = useTranslation("editor");
  const aui = useAui();
  const title = useAuiState((state) => state.threadListItem.title) ?? t("chat.newChat");
  const [draft, setDraft] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setDraft(title);
    }
  }, [title]);

  const commitRename = (): void => {
    const next = draft.trim();

    if (next.length > 0 && next !== title) {
      void aui.threadListItem.rename(next);

      return;
    }

    setDraft(title);
  };

  const onRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    event.stopPropagation();

    if (event.key === "Enter") {
      event.preventDefault();
      inputRef.current?.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setDraft(title);
      inputRef.current?.blur();
    }
  };

  return (
    <header className="flex h-10 shrink-0 items-center gap-2 border-b px-2.5">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="h-7 w-7 p-0"
        aria-label={properties.sidebarOpen ? t("chat.hideChatHistory") : t("chat.showChatHistory")}
        onClick={() => properties.onSidebarOpenChange(!properties.sidebarOpen)}
      >
        {properties.sidebarOpen ? <PanelLeftClose aria-hidden="true" className="size-3.5" /> : <PanelLeftOpen aria-hidden="true" className="size-3.5" />}
      </Button>
      <input
        ref={inputRef}
        value={draft}
        aria-label={t("chat.rename")}
        title={t("chat.rename")}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commitRename}
        onKeyDown={onRenameKeyDown}
        className="min-w-0 flex-1 truncate rounded-sm bg-transparent text-sm font-medium outline-none focus-visible:bg-accent/40"
      />
      <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" aria-label={t("chat.newChat")} title={t("chat.newChat")} data-testid="chat-header-new-chat" asChild>
        <ThreadListPrimitive.New>
          <SquarePen aria-hidden="true" className="size-3.5" />
        </ThreadListPrimitive.New>
      </Button>
      {properties.follow !== undefined && <AgentFollowModeButton {...properties.follow} />}
      <McpModeToggleButton active={false} onToggle={properties.onEnterMcpMode} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t("chat.archivedChats")}
        title={t("chat.archivedChats")}
        onClick={properties.onOpenArchivedChats}
        className="h-7 w-7 p-0"
        data-testid="chat-archived-button"
      >
        <Archive aria-hidden="true" className="size-3.5" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t("chat.aiSettings")}
        title={t("chat.aiSettings")}
        onClick={properties.onOpenAiSettings}
        className="h-7 w-7 p-0"
      >
        <Settings2 aria-hidden="true" className="size-3.5" />
      </Button>
    </header>
  );
}

function PackChatComposerSlot(properties: {
  readonly scope: ChatScope;
  readonly store: ScopedChatStore;
  readonly models: readonly ResolvedChatModel[];
  readonly modelOptions: readonly ModelOption[];
  readonly mentionItems: readonly MentionItem[];
  readonly readClipboardImage?: () => Promise<ClipboardImage | null>;
  readonly pickChatAttachments?: () => Promise<readonly File[] | null>;
})
{
  const { scope, store, models, modelOptions, mentionItems, readClipboardImage, pickChatAttachments } = properties;
  const modelName = useAuiState((state) => state.modelContext.modelName);
  const selected = modelName === undefined ? null : models.find((model) => `${model.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${model.modelId}` === modelName) ?? null;
  const decision = selected === null ? null : CapabilityPolicy.evaluateImageInput(selected.record);
  const unsupported = decision !== null && !decision.allowed && !decision.requiresVerification;

  const loadChatSelection = useCallback(async (chatId: string) => {
    const session = await store.getSession(scope, chatId);

    if (session === null) {
      return null;
    }

    return { profileId: session.profileId, modelId: session.modelId, reasoningEffort: session.reasoningEffort };
  }, [scope, store]);

  const saveChatSelection = useCallback((chatId: string, update: ChatSelectionUpdate) => {
    void store.setChatSelection(scope, chatId, update);
  }, [scope, store]);

  const saveChatReasoningEffort = useCallback((chatId: string, effort: ReasoningEffort | null) => {
    void store.setChatReasoningEffort(scope, chatId, effort);
  }, [scope, store]);

  return (
    <AssistantChatComposer
      loadChatSelection={loadChatSelection}
      saveChatSelection={saveChatSelection}
      saveChatReasoningEffort={saveChatReasoningEffort}
      models={models}
      modelOptions={modelOptions}
      imagesEnabled={!unsupported}
      imageBlockedNo={unsupported}
      readClipboardImage={readClipboardImage ?? (() => Promise.resolve(null))}
      pickChatAttachments={pickChatAttachments}
      {...(mentionItems.length === 0 ? {} : { mentionItems })}
    />
  );
}

function PackChatRuntimeBridge({
  onRegisterStop,
  onRegisterAttachmentDrop,
  onRegisterComposerDraft,
  restoredChatToken,
  onActiveChatChange,
}: {
  readonly onRegisterStop?: (stop: (() => Promise<void>) | null) => void;
  readonly onRegisterAttachmentDrop?: (add: ((files: readonly File[]) => Promise<void>) | null) => void;
  readonly onRegisterComposerDraft?: (insert: ((parts: readonly ComposerDraftPart[]) => void) | null) => void;
  readonly restoredChatToken?: number;
  readonly onActiveChatChange?: (chatId: string | null) => void;
})
{
  const aui = useAui();
  const restoredRef = useRef(restoredChatToken);
  const activeChatId = useAuiState((state) => state.threadListItem.remoteId) ?? null;

  useEffect(() => {
    onActiveChatChange?.(activeChatId);
  }, [activeChatId, onActiveChatChange]);

  useEffect(() => {
    if (restoredChatToken !== undefined && restoredChatToken !== restoredRef.current) {
      restoredRef.current = restoredChatToken;
      void aui.threads.reload();
    }
  }, [aui, restoredChatToken]);

  useEffect(() => {
    if (onRegisterStop === undefined) {
      return;
    }

    onRegisterStop(() => {
      aui.thread.cancelRun();

      return Promise.resolve();
    });

    return () => onRegisterStop(null);
  }, [aui, onRegisterStop]);

  useEffect(() => {
    if (onRegisterAttachmentDrop === undefined) {
      return;
    }

    onRegisterAttachmentDrop(async (files) => {
      for (const file of files) {
        await aui.composer.addAttachment(file);
      }
    });

    return () => onRegisterAttachmentDrop(null);
  }, [aui, onRegisterAttachmentDrop]);

  useEffect(() => {
    if (onRegisterComposerDraft === undefined) {
      return;
    }

    onRegisterComposerDraft((parts) => {
      const text = aui.composer.getState().text;
      const separator = text.length === 0 || /\s$/u.test(text) ? "" : " ";
      const draft = parts.map((part) => (typeof part === "string" ? part : MentionDirectiveCodec.serialize(part))).join(" ");

      aui.composer.setText(`${text}${separator}${draft} `);
    });

    return () => onRegisterComposerDraft(null);
  }, [aui, onRegisterComposerDraft]);

  return null;
}
