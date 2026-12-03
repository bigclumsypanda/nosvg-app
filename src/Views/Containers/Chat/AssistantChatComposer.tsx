import { useThreadTokenUsage } from "@assistant-ui/ai-sdk";
import {
  type Attachment,
  AttachmentPrimitive,
  ComposerPrimitive,
  type ImageMessagePart,
  type Unstable_Mention,
  type Unstable_TriggerItem,
  unstable_useMentionAdapter,
  useAui,
  useAuiState,
} from "@assistant-ui/react";
import { type DirectiveChipProps, LexicalComposerInput } from "@assistant-ui/react-lexical";
import { FileText, Frame, Image, ImageOff, Layers3, Paperclip } from "lucide-react";
import { type ClipboardEvent, type MouseEvent, type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ChatSelectionUpdate } from "@/Application/Chat/Interfaces/ChatSelectionUpdate";
import type { ResolvedChatModel } from "@/Application/Chat/Interfaces/ResolvedChatModel";
import { FILE_MENTION_TYPE } from "@/Application/Chat/Mentions/Config/FileMentionConfig";
import { ReasoningEffortCodec } from "@/Application/Chat/Persistence/ReasoningEffortCodec";
import type { ReasoningEffort } from "@/Application/Chat/Types/ReasoningEffort";
import { FileDropClassifier } from "@/Application/Documents/FileDrop/FileDropClassifier";
import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import { ComposerSendStopButton } from "@/Views/Components/Chat/ComposerSendStopButton";
import { MentionChip } from "@/Views/Components/Chat/MentionChip";
import { Alert, AlertDescription } from "@/Views/Components/Ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/Views/Components/Ui/select";
import { ContextDisplay } from "@/Views/Components/Vendor/AssistantUi/context-display.aui";
import {
  DEFAULT_EFFORT_OPTIONS,
  type ModelOption,
  ModelSelectorContent,
  type ModelSelectorEffortOption,
  ModelSelectorList,
  ModelSelectorRoot,
  ModelSelectorSearch,
  ModelSelectorTrigger,
  ModelSelectorValue,
  resolveModelEffort,
} from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { useAttachmentMentions } from "@/Views/Hooks/Chat/useAttachmentMentions";
import { useMonotonicTokenUsage } from "@/Views/Hooks/Chat/useMonotonicTokenUsage";
import { DOCUMENT_CHAT_MODEL_ID_SEPARATOR } from "@/Views/Models/Chat/AssistantUi/Config/DocumentChatModelConfig";
import { MAX_MENTION_SUGGESTIONS } from "@/Views/Models/Chat/Config/MentionSuggestionConfig";
import { MentionFormatter } from "@/Views/Models/Chat/Mentions/MentionFormatter";

export interface AssistantChatComposerProps
{
  readonly loadChatSelection: (chatId: string) => Promise<
    {
      readonly profileId: string | null;
      readonly modelId: string | null;
      readonly reasoningEffort: ReasoningEffort | null;
    } | null
  >;
  readonly saveChatSelection: (chatId: string, update: ChatSelectionUpdate) => void;
  readonly saveChatReasoningEffort: (chatId: string, effort: ReasoningEffort | null) => void;
  readonly models: readonly ResolvedChatModel[];
  readonly modelOptions: readonly ModelOption[];
  readonly imagesEnabled: boolean;
  readonly imageBlockedNo: boolean;
  readonly readClipboardImage: () => Promise<ClipboardImage | null>;
  readonly pickChatAttachments?: () => Promise<readonly File[] | null>;
  readonly mentionItems?: readonly Unstable_Mention[];
}

function effortOptionsFor(modelOptions: readonly ModelOption[], modelId: string | undefined): readonly ModelSelectorEffortOption[]
{
  const optionEfforts = modelOptions.find((option) => option.id === modelId)?.efforts;

  if (optionEfforts === true) {
    return DEFAULT_EFFORT_OPTIONS;
  }

  return optionEfforts === undefined || optionEfforts === false ? [] : optionEfforts;
}

function resolveEffortValue(modelOptions: readonly ModelOption[], modelId: string | undefined, effort: string | undefined): string | undefined
{
  const options = effortOptionsFor(modelOptions, modelId);

  return resolveModelEffort(modelOptions, modelId, effort)
    ?? options.find((option) => option.id === "medium")?.id
    ?? options.find((option) => option.id === "none")?.id
    ?? options[0]?.id;
}

export function AssistantChatComposer(properties: AssistantChatComposerProps)
{
  const { loadChatSelection, saveChatSelection, saveChatReasoningEffort, models, modelOptions, imagesEnabled, imageBlockedNo, readClipboardImage, pickChatAttachments, mentionItems } = properties;
  const { t } = useTranslation("editor");
  const aui = useAui();
  const isRunning = useAuiState((state) => state.thread.isRunning);
  const canSend = useAuiState((state) => state.composer.canSend);
  const messages = useAuiState((state) => state.thread.messages);

  useAttachmentMentions();

  const remoteId = useAuiState((state) => {
    const activeId = state.threads.mainThreadId;

    return state.threads.threadItems.find((item) => item.id === activeId)?.remoteId;
  });

  const reportedUsage = useThreadTokenUsage();
  const [selectedModel, setSelectedModel] = useState<string | undefined>(undefined);
  const [selectedEffort, setSelectedEffort] = useState<string | undefined>(undefined);
  const [attachmentError, setAttachmentError] = useState(false);
  const explicitSelectionRef = useRef<{ readonly chatId: string; readonly profileId: string; readonly modelId: string; readonly reasoningEffort: ReasoningEffort | null } | null>(null);

  const defaultModelId = useMemo(() => {
    const preferred = models.find((model) => model.isDefault === true);
    const preferredId = preferred === undefined ? undefined : `${preferred.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${preferred.modelId}`;
    const isOffered = preferredId !== undefined && modelOptions.some((option) => option.id === preferredId);

    return isOffered ? preferredId : modelOptions[0]?.id;
  }, [modelOptions, models]);

  useEffect(() => {
    let disposed = false;

    if (remoteId === undefined) {
      const unpersistedPick = explicitSelectionRef.current !== null && explicitSelectionRef.current.chatId === "" ? explicitSelectionRef.current : null;

      if (unpersistedPick !== null) {
        setSelectedModel(`${unpersistedPick.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${unpersistedPick.modelId}`);
        setSelectedEffort(unpersistedPick.reasoningEffort ?? undefined);

        return () => {
          disposed = true;
        };
      }

      setSelectedModel(defaultModelId);
      setSelectedEffort(undefined);

      return () => {
        disposed = true;
      };
    }

    void loadChatSelection(remoteId).then((selection) => {
      if (disposed) {
        return;
      }

      const hasStoredSelection = selection?.profileId !== null && selection?.profileId !== undefined && selection?.modelId !== null;
      let stored: string | undefined;

      if (hasStoredSelection && selection !== null && selection !== undefined) {
        stored = `${selection.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${selection.modelId}`;
      }

      const explicit = explicitSelectionRef.current;

      if (explicit !== null && (explicit.chatId === remoteId || explicit.chatId === "")) {
        const explicitId = `${explicit.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${explicit.modelId}`;
        const stillListed = modelOptions.length === 0 || modelOptions.some((option) => option.id === explicitId);

        if (stillListed) {
          setSelectedModel(explicitId);

          if (stored === explicitId && selection?.reasoningEffort === explicit.reasoningEffort) {
            setSelectedEffort(explicit.reasoningEffort ?? undefined);
            explicitSelectionRef.current = null;
          } else {
            setSelectedEffort(explicit.reasoningEffort ?? undefined);
            explicitSelectionRef.current = { ...explicit, chatId: remoteId };
            saveChatSelection(remoteId, { profileId: explicit.profileId, modelId: explicit.modelId, reasoningEffort: explicit.reasoningEffort });
          }

          return;
        }

        explicitSelectionRef.current = null;
      }

      const storedAvailable = stored !== undefined && (modelOptions.length === 0 || modelOptions.some((option) => option.id === stored));

      if (storedAvailable) {
        setSelectedModel(stored);
        setSelectedEffort(selection?.reasoningEffort ?? undefined);

        return;
      }

      const seededModel = defaultModelId;
      const seededEffort = resolveEffortValue(modelOptions, seededModel, undefined) ?? "";

      setSelectedModel(seededModel);
      setSelectedEffort(ReasoningEffortCodec.from(seededEffort) ?? undefined);

      if (seededModel === undefined) {
        return;
      }

      const separator = seededModel.indexOf(DOCUMENT_CHAT_MODEL_ID_SEPARATOR);

      if (separator > 0) {
        saveChatSelection(remoteId, {
          profileId: seededModel.slice(0, separator),
          modelId: seededModel.slice(separator + DOCUMENT_CHAT_MODEL_ID_SEPARATOR.length),
          reasoningEffort: ReasoningEffortCodec.from(seededEffort),
        });
      }
    });

    return () => {
      disposed = true;
    };
  }, [defaultModelId, loadChatSelection, modelOptions, remoteId, saveChatSelection]);

  const activeModel = models.find((model) => `${model.profileId}${DOCUMENT_CHAT_MODEL_ID_SEPARATOR}${model.modelId}` === selectedModel) ?? null;
  const contextWindow = activeModel?.record.contextWindow ?? 16_000;

  const estimatedTokens = useMemo(() => {
    let characters = 0;

    for (const message of messages) {
      for (const part of message.content) {
        if (part.type === "text" || part.type === "reasoning") {
          characters += part.text.length;
        } else if (part.type === "tool-call") {
          characters += part.argsText.length;
        } else if (part.type === "image") {
          characters += 1_000;
        }
      }
    }

    return Math.max(0, Math.ceil(characters / 4));
  }, [messages]);

  const usage = useMonotonicTokenUsage(reportedUsage ?? { totalTokens: estimatedTokens, inputTokens: estimatedTokens, outputTokens: 0 }, remoteId ?? "unpersisted");

  const effortOptions = effortOptionsFor(modelOptions, selectedModel);
  const effortValue = resolveEffortValue(modelOptions, selectedModel, selectedEffort);

  useEffect(() => {
    if (selectedModel === undefined) {
      return;
    }

    const config = {
      config: {
        modelName: selectedModel,
        ...(effortValue !== undefined ? { reasoningEffort: effortValue } : undefined),
      },
    };

    return aui.modelContext.register({
      getModelContext: () => config,
    });
  }, [aui, effortValue, selectedModel]);

  const persistModel = (value: string): void => {
    setSelectedModel(value);
    const separator = value.indexOf(DOCUMENT_CHAT_MODEL_ID_SEPARATOR);
    const effort = ReasoningEffortCodec.from(resolveEffortValue(modelOptions, value, selectedEffort) ?? "");
    setSelectedEffort(effort ?? undefined);

    if (separator <= 0) {
      return;
    }

    const profileId = value.slice(0, separator);
    const pickedModelId = value.slice(separator + DOCUMENT_CHAT_MODEL_ID_SEPARATOR.length);
    explicitSelectionRef.current = { chatId: remoteId ?? "", profileId, modelId: pickedModelId, reasoningEffort: effort };

    if (remoteId === undefined) {
      return;
    }

    saveChatSelection(remoteId, {
      profileId,
      modelId: pickedModelId,
      reasoningEffort: effort,
    });
  };

  const persistEffort = (value: string): void => {
    const effort = ReasoningEffortCodec.from(value);
    setSelectedEffort(effort ?? undefined);
    const separator = selectedModel?.indexOf(DOCUMENT_CHAT_MODEL_ID_SEPARATOR) ?? -1;

    if (selectedModel !== undefined && separator > 0) {
      const profileId = selectedModel.slice(0, separator);
      const pickedModelId = selectedModel.slice(separator + DOCUMENT_CHAT_MODEL_ID_SEPARATOR.length);
      explicitSelectionRef.current = { chatId: remoteId ?? "", profileId, modelId: pickedModelId, reasoningEffort: effort };
    }

    if (remoteId !== undefined) {
      saveChatReasoningEffort(remoteId, effort);
    }
  };

  const imageFiles = (data: DataTransfer): readonly File[] => {
    const fromFiles = Array.from(data.files).filter((file) => file.type.startsWith("image/"));

    if (fromFiles.length > 0) {
      return fromFiles;
    }

    return Array.from(data.items)
      .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
      .flatMap((item) => {
        const file = item.getAsFile();

        return file === null ? [] : [file];
      });
  };

  const handlePasteCapture = (event: ClipboardEvent<HTMLElement>): void => {
    const pastedText = event.clipboardData.getData("text/plain");

    if (!imagesEnabled || !FileDropClassifier.isSvgMarkup(pastedText)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    void aui.composer.addAttachment(new File([pastedText], t("chat.pastedSvgName"), { type: "image/svg+xml" }));
  };

  const handlePaste = (event: ClipboardEvent<HTMLElement>): void => {
    if (!imagesEnabled) {
      return;
    }

    const files = imageFiles(event.clipboardData);

    if (files.length > 0) {
      event.preventDefault();

      for (const file of files) {
        void aui.composer.addAttachment(file);
      }

      return;
    }

    if (event.clipboardData.files.length > 0 || Array.from(event.clipboardData.items).some((item) => item.kind === "file")) {
      return;
    }

    if (event.clipboardData.getData("text/plain").length > 0) {
      return;
    }

    void readClipboardImage()
      .then((image) => image === null ? undefined : aui.composer.addAttachment(new File([new Uint8Array(image.png)], "clipboard-image.png", { type: "image/png" })))
      .catch(() => undefined);
  };

  const previewUrl = (attachment: Attachment): string | null => {
    const image = attachment.content?.find((part): part is ImageMessagePart => part.type === "image");

    return image?.image ?? null;
  };

  const handlePickClick = (event: MouseEvent<HTMLButtonElement>): void => {
    if (pickChatAttachments === undefined) {
      return;
    }

    event.preventDefault();

    void pickChatAttachments().then(async (files) => {
      if (files === null) {
        return;
      }

      setAttachmentError(false);

      for (const file of files) {
        await aui.composer.addAttachment(file);
      }
    }).catch(() => setAttachmentError(true));
  };

  const mentionFormatter = useMemo(() => new MentionFormatter(), []);

  const mention = unstable_useMentionAdapter({
    items: mentionItems ?? [],
    formatter: mentionFormatter,
    includeModelContextTools: false,
  });

  const mentionAdapter = useMemo(() => ({
    ...mention.adapter,
    categoryItems: (categoryId: string) => mention.adapter.categoryItems(categoryId).slice(0, MAX_MENTION_SUGGESTIONS),
    search: (query: string) => (mention.adapter.search?.(query) ?? []).slice(0, MAX_MENTION_SUGGESTIONS),
  }), [mention.adapter]);

  const mentionsEnabled = mentionItems !== undefined;

  const composer = (
    <ComposerPrimitive.Root
      className="nosvg-composer relative z-10 mx-auto flex w-full max-w-4xl shrink-0 flex-col gap-2 rounded-2xl border bg-background p-2.5 shadow-sm transition-shadow focus-within:shadow-md"
      data-testid="chat-composer-form"
      data-running={isRunning}
    >
      {imageBlockedNo && (
        <Alert role="status" className="border-muted bg-muted/40 px-3 py-2 text-xs">
          <ImageOff aria-hidden="true" />
          <AlertDescription className="text-xs text-muted-foreground">{t("chat.imageBlocked")}</AlertDescription>
        </Alert>
      )}
      {attachmentError && (
        <Alert role="status" className="border-destructive/50 px-3 py-2 text-xs">
          <AlertDescription className="text-xs">{t("chat.attachmentInvalid")}</AlertDescription>
        </Alert>
      )}
      <ComposerPrimitive.AttachmentDropzone className="flex flex-col gap-2" onDrop={(event) => event.stopPropagation()}>
        <div className="flex flex-wrap gap-2 empty:hidden">
          <ComposerPrimitive.Attachments>
            {({ attachment }) => {
              const thumbnail = previewUrl(attachment);
              let thumbnailNode: ReactNode;

              if (thumbnail === null) {
                thumbnailNode = <AttachmentPrimitive.unstable_Thumb className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-muted text-[0.6rem] uppercase" />;
              } else {
                thumbnailNode = <img src={thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md object-cover" data-testid={`attachment-preview-${attachment.id}`} />;
              }

              return (
                <AttachmentPrimitive.Root
                  key={attachment.id}
                  className="group relative flex w-40 shrink-0 items-center gap-2 rounded-lg border bg-muted/40 p-1.5 text-xs"
                >
                  {thumbnailNode}
                  <span className="min-w-0 flex-1 truncate">
                    <AttachmentPrimitive.Name />
                  </span>
                  <AttachmentPrimitive.Remove
                    aria-label={t("chat.removeAttachment", { name: attachment.name })}
                    className="absolute right-1 top-1 rounded bg-background/80 px-1 opacity-0 shadow-sm transition-opacity hover:bg-accent group-hover:opacity-100 group-focus-within:opacity-100"
                  >
                    ×
                  </AttachmentPrimitive.Remove>
                </AttachmentPrimitive.Root>
              );
            }}
          </ComposerPrimitive.Attachments>
        </div>
        <LexicalComposerInput
          data-testid="chat-composer"
          submitMode="enter"
          onPaste={handlePaste}
          onPasteCapture={handlePasteCapture}
          placeholder={mentionsEnabled ? t("chat.mentionHint") : t("chat.composerPlaceholder")}
          aria-label={t("chat.composerLabel")}
          formatter={mentionFormatter}
          directiveChip={ComposerMentionChip}
          className="relative max-h-48 min-h-9 w-full bg-transparent px-1.5 py-1 text-[13px] leading-[1.55] outline-none [&_.aui-lexical-input]:min-h-9 [&_.aui-lexical-input]:outline-none [&_.aui-lexical-placeholder]:pointer-events-none [&_.aui-lexical-placeholder]:absolute [&_.aui-lexical-placeholder]:inset-x-1.5 [&_.aui-lexical-placeholder]:top-1 [&_.aui-lexical-placeholder]:text-muted-foreground"
        />
        <div className="flex min-w-0 items-center gap-1.5">
          <ComposerPrimitive.AddAttachment
            multiple
            aria-label={t("chat.attachFile")}
            title={t("chat.attachFile")}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            data-testid="chat-attach-image"
            onClick={handlePickClick}
          >
            <Paperclip aria-hidden="true" className="size-3.5" />
          </ComposerPrimitive.AddAttachment>
          <span data-testid="chat-model-picker" className="min-w-0">
            <ModelSelectorRoot
              models={modelOptions}
              value={selectedModel}
              onValueChange={persistModel}
            >
              <ModelSelectorTrigger variant="ghost" size="sm" className="max-w-64 [&>svg]:size-3.5">
                <ModelSelectorValue showEffort={false} />
              </ModelSelectorTrigger>
              <ModelSelectorContent align="start" side="top" searchable>
                <ModelSelectorSearch />
                <ModelSelectorList />
              </ModelSelectorContent>
            </ModelSelectorRoot>
          </span>
          {effortOptions.length > 0 && (
            <Select value={effortValue ?? ""} onValueChange={persistEffort}>
              <SelectTrigger
                data-testid="chat-reasoning-select"
                size="sm"
                aria-label={t("chat.reasoningLabel")}
                title={t("chat.reasoningHint")}
                className="w-auto shrink-0 gap-1 border-transparent bg-transparent px-2 text-xs font-medium shadow-none hover:bg-accent focus-visible:border-transparent focus-visible:ring-0 data-[size=sm]:py-1 [&>svg]:size-3.5"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" side="top" align="start" sideOffset={6} className="min-w-40 rounded-xl p-1">
                {effortOptions.map((option) => (
                  <SelectItem key={option.id} value={option.id} className="rounded-lg py-2 ps-3 pe-8 text-sm font-medium">
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <ContextDisplay.Bar
            key={remoteId ?? "unpersisted"}
            modelContextWindow={contextWindow}
            usage={usage}
            side="top"
            className="ml-auto flex"
          />
          <ComposerSendStopButton
            running={isRunning}
            disabled={!isRunning && !canSend}
            label={isRunning ? t("chat.stop") : t("chat.send")}
            onClick={() => {
              if (isRunning) {
                aui.thread.cancelRun();

                return;
              }

              aui.composer.send();
            }}
          />
        </div>
        <p className="px-1 text-[0.7rem] text-muted-foreground">{t("chat.keyboardHint")}</p>
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );

  if (!mentionsEnabled) {
    return composer;
  }

  return (
    <div className="relative mx-auto w-full max-w-4xl">
      <ComposerPrimitive.Unstable_TriggerPopoverRoot>
        <ComposerPrimitive.Unstable_TriggerPopover char="@" adapter={mentionAdapter}>
          <ComposerPrimitive.Unstable_TriggerPopover.Directive
            formatter={mention.directive.formatter}
            onInserted={mention.directive.onInserted}
          />
          <ComposerPrimitive.Unstable_TriggerPopoverItems>
            {(items) => <AssistantChatMentionSuggestions items={items} />}
          </ComposerPrimitive.Unstable_TriggerPopoverItems>
        </ComposerPrimitive.Unstable_TriggerPopover>
        {composer}
      </ComposerPrimitive.Unstable_TriggerPopoverRoot>
    </div>
  );
}

function AssistantChatMentionSuggestions({ items }: { readonly items: readonly Unstable_TriggerItem[] })
{
  const { t } = useTranslation("editor");

  return (
    <div
      role="listbox"
      aria-label={t("chat.mentionsLabel")}
      className="absolute inset-x-2 bottom-full z-0 -mb-4 rounded-t-xl border border-b-0 bg-popover px-1 pt-1 pb-5 text-popover-foreground shadow-[0_-8px_20px_-12px_rgb(0_0_0/0.25)] duration-200 ease-out animate-in fade-in-0 slide-in-from-bottom-4"
    >
      {items.map((item, index) => {
        const isLayerItem = item.type === "layer";
        const isReferenceItem = item.type === "reference";
        let Icon = Frame;

        if (isLayerItem) {
          Icon = Layers3;
        } else if (isReferenceItem) {
          Icon = Image;
        } else if (item.type === FILE_MENTION_TYPE) {
          Icon = FileText;
        }

        const path = item.label.split(" / ");
        const name = path.at(-1) ?? item.label;
        const parent = path.slice(0, -1).join(" / ");
        let detail = parent.length > 0 ? parent : item.description;

        if (item.type === FILE_MENTION_TYPE) {
          detail = t(`files.kinds.${item.description ?? "document"}`);
        }

        const typeLabel = t(`chat.mentionTypes.${item.type}`, { defaultValue: item.type });

        return (
          <ComposerPrimitive.Unstable_TriggerPopoverItem
            key={`${item.type}-${item.id}`}
            item={item}
            index={index}
            title={detail === undefined || detail.length === 0 ? `${typeLabel}: ${name}` : `${typeLabel}: ${name} · ${detail}`}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-xs outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="sr-only">{typeLabel}</span>
            <span className="min-w-0 flex-1 truncate text-start font-medium">{name}</span>
            {detail !== undefined && detail.length > 0 && <span className="max-w-[45%] shrink-0 truncate text-[0.7rem] text-muted-foreground">{detail}</span>}
          </ComposerPrimitive.Unstable_TriggerPopoverItem>
        );
      })}
    </div>
  );
}

function ComposerMentionChip({ directiveId, directiveType, label }: DirectiveChipProps)
{
  return <MentionChip id={directiveId} type={directiveType} label={label} />;
}
