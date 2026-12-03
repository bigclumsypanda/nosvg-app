import { Check, CircleDashed, Eye, Hammer, Loader2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { ChatToolActivity } from "@/Application/Chat/Interfaces/ChatToolActivity";
import { MCP_TOOL_NAME_PREFIX } from "@/Application/Mcp/Config/McpConfig";
import { Image } from "@/Views/Components/Vendor/AssistantUi/image";
import { cn } from "@/Views/Lib/Cn/cn";

import { ReferenceToolPreview } from "./ReferenceToolPreview";
import { ToolFilePreviews } from "./ToolFilePreviews";

export function ToolActivityCard({
  activity,
  onUndo,
}: {
  readonly activity: ChatToolActivity;
  readonly onUndo?: () => void;
})
{
  const { t } = useTranslation("editor");
  const [expanded, setExpanded] = useState(false);
  const isMutation = activity.kind === "mutation";

  const failed = activity.status === "failed"
    || activity.status === "conflict"
    || activity.status === "cancelled";

  const labelSet = activity.status === "succeeded" ? "tools" : "toolsInProgress";

  const isRemoteTool = activity.toolName.startsWith(MCP_TOOL_NAME_PREFIX);
  const label = isRemoteTool ? activity.toolName : t(`chat.${labelSet}.${activity.toolName}`, { defaultValue: activity.toolName });

  const showsDetail = (activity.input !== undefined && activity.input !== null)
    || (activity.output !== undefined && activity.output !== null)
    || activity.detail !== null
    || activity.affectedIds.length > 0;

  const hasInput = activity.input !== undefined && activity.input !== null;
  const hasOutput = activity.output !== undefined && activity.output !== null;
  const hasDetail = activity.detail !== null;
  const hasAffectedLayers = activity.affectedIds.length > 0;
  let inputSection: string | null = null;

  if (hasInput && activity.input !== undefined && activity.input !== null) {
    inputSection = `${t("chat.toolInput")}\n${activity.input}`;
  }

  let outputSection: string | null = null;

  if (hasOutput && activity.output !== undefined && activity.output !== null) {
    outputSection = `${t("chat.toolOutput")}\n${activity.output}`;
  }

  let detailTextSection: string | null = null;

  if (hasDetail && activity.detail !== null) {
    detailTextSection = `${t("chat.toolDetail")}\n${activity.detail}`;
  }

  let affectedSection: string | null = null;

  if (hasAffectedLayers) {
    affectedSection = t("chat.affectedLayers", {
      count: activity.affectedIds.length,
      names: activity.affectedIds.join(", "),
    });
  }

  const detailSections = [
    inputSection,
    outputSection,
    detailTextSection,
    affectedSection,
  ].filter((section): section is string => section !== null && section.length > 0);

  const isRunning = activity.status === "running";
  const isSucceeded = activity.status === "succeeded";
  const isRequested = activity.status === "requested";
  let statusIcon = <TriangleAlert aria-hidden="true" className="h-3.5 w-3.5 text-destructive" />;

  if (isRunning) {
    statusIcon = <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />;
  } else if (isSucceeded) {
    statusIcon = <Check aria-hidden="true" className="h-3.5 w-3.5 text-success" />;
  } else if (isRequested) {
    statusIcon = <CircleDashed aria-hidden="true" className="h-3.5 w-3.5 text-muted-foreground" />;
  }

  const detailId = showsDetail === false ? undefined : `tool-detail-${activity.toolCallId}`;
  const toggleLabel = expanded ? t("chat.hideDetails") : t("chat.showDetails");

  const statusLabel = t(`chat.toolStatus.${activity.status}`, {
    defaultValue: activity.status,
  });

  return (
    <div
      data-testid={`tool-card-${activity.kind}`}
      data-tool-status={activity.status}
      className={cn(
        "flex animate-in flex-col gap-2 rounded-lg border bg-muted/20 px-3 py-2 text-xs fade-in slide-in-from-bottom-1 duration-300 motion-reduce:animate-none",
        isMutation ? "border-warning/40" : "border-info/30",
        failed && "border-destructive/50",
      )}
    >
      <div className="flex items-center gap-1.5">
        {isMutation ? <Hammer aria-hidden="true" className="h-3.5 w-3.5 shrink-0" /> : <Eye aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />}
        <span className="shrink-0 font-medium whitespace-nowrap">{label}</span>
        {activity.summary !== null && activity.summary.length > 0 && <span className="min-w-0 truncate text-muted-foreground">{activity.summary}</span>}
        <span className="sr-only">{statusLabel}</span>
        {statusIcon}
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {isMutation && activity.revision !== null && (
            <span className="text-muted-foreground">
              {t("chat.revision", { revision: activity.revision })}
            </span>
          )}
          {isMutation && activity.revision !== null && onUndo !== undefined && (
            <button
              type="button"
              className="rounded border px-1.5 py-0.5 font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
              onClick={onUndo}
            >
              {t("chat.undo")}
            </button>
          )}
          {showsDetail && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={detailId}
              aria-label={`${toggleLabel}: ${label}`}
              className="rounded px-1 py-0.5 text-muted-foreground underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              onClick={() => setExpanded((value) => !value)}
            >
              {toggleLabel}
            </button>
          )}
        </span>
      </div>
      {activity.preview !== null && activity.preview !== undefined && (
        <figure className="max-w-sm" data-testid="tool-render-preview">
          <Image.Root variant="muted" size="full">
            <Image.Zoom
              src={`data:${activity.preview.mediaType};base64,${activity.preview.dataBase64}`}
              alt={t("chat.renderPreviewAlt", { layer: activity.preview.layerId })}
            >
              <Image.Preview
                src={`data:${activity.preview.mediaType};base64,${activity.preview.dataBase64}`}
                alt={t("chat.renderPreviewAlt", { layer: activity.preview.layerId })}
                className="max-h-64"
              />
            </Image.Zoom>
          </Image.Root>
          <figcaption className="mt-1 text-[0.7rem] text-muted-foreground">
            {t("chat.renderPreviewCaption", {
              layer: activity.preview.layerId,
              width: activity.preview.width,
              height: activity.preview.height,
            })}
          </figcaption>
        </figure>
      )}
      {activity.referencePreview !== null && activity.referencePreview !== undefined && <ReferenceToolPreview preview={activity.referencePreview} />}
      {activity.files !== undefined && activity.files.length > 0 && <ToolFilePreviews files={activity.files} />}
      {expanded && (
        <pre
          id={detailId}
          className="max-h-32 overflow-auto whitespace-pre-wrap break-words rounded bg-muted/60 p-1.5 font-mono text-[0.7rem] text-muted-foreground"
        >
          {detailSections.join("\n\n")}
        </pre>
      )}
    </div>
  );
}
