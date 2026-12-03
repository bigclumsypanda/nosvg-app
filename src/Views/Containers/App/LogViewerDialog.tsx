import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { StructuredLogEntry } from "@/Application/Diagnostics/Interfaces/StructuredLogEntry";
import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { Button } from "@/Views/Components/Ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/Views/Components/Ui/dialog";
import { useDiagnosticsExport } from "@/Views/Hooks/Diagnostics/useDiagnosticsExport";

function entryMessage(entry: StructuredLogEntry): string | null
{
  const nested = entry.data.error;

  if (typeof nested === "object" && nested !== null && "message" in nested && typeof nested.message === "string") {
    return nested.message;
  }

  if (typeof entry.data.message === "string") {
    return entry.data.message;
  }

  if (Object.keys(entry.data).length === 0) {
    return null;
  }

  const rendered = JSON.stringify(entry.data);

  return rendered.length > 240 ? `${rendered.slice(0, 240)}…` : rendered;
}

export function LogViewerDialog({
  bridge,
  providerRegistry,
  onClose,
}: {
  readonly bridge: NativeBridge | undefined;
  readonly providerRegistry: PiProviderRegistry | undefined;
  readonly onClose: () => void;
})
{
  const { t, i18n } = useTranslation("app");
  const [entries] = useState(() => StructuredLoggerFactory.applicationLogger.entries.filter((entry) => entry.level === "error" || entry.level === "warn"));
  const { exportState, exportDiagnostics } = useDiagnosticsExport(bridge, providerRegistry);
  const timeFormat = new Intl.DateTimeFormat(i18n.language, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const formatTime = (timestamp: string): string => {
    const date = new Date(timestamp);

    return Number.isNaN(date.getTime()) ? timestamp : timeFormat.format(date);
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
    >
      <DialogContent className="sm:max-w-xl" data-testid="log-viewer-dialog">
        <DialogHeader>
          <DialogTitle>{t("errorLog.title")}</DialogTitle>
        </DialogHeader>
        {entries.length === 0 ? <p className="text-sm text-muted-foreground">{t("errorLog.empty")}</p> : (
          <ul className="max-h-[50vh] divide-y overflow-auto rounded-md border">
            {entries.map((entry, index) => {
              const message = entryMessage(entry);

              return (
                <li className="flex items-baseline gap-2 px-3 py-1.5 text-xs" key={`${entry.timestamp}-${entry.event}-${index}`}>
                  <span className="shrink-0 tabular-nums text-muted-foreground">{formatTime(entry.timestamp)}</span>
                  <span className={entry.level === "error" ? "shrink-0 font-semibold text-destructive" : "shrink-0 font-semibold text-warning"}>
                    {t(entry.level === "error" ? "errorLog.levels.error" : "errorLog.levels.warn")}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{entry.event}</span>
                    {message !== null && <span className="block break-words text-muted-foreground">{message}</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <DialogFooter>
          {exportState === "exported" && (
            <p className="text-xs text-muted-foreground" role="status">
              {t("settings:diagnostics.exported")}
            </p>
          )}
          {exportState === "failed" && (
            <p className="text-xs text-destructive" role="alert">
              {t("settings:diagnostics.failed")}
            </p>
          )}
          {bridge !== undefined && (
            <Button
              disabled={exportState === "exporting"}
              size="sm"
              type="button"
              variant="outline"
              onClick={exportDiagnostics}
            >
              {exportState === "exporting" ? t("settings:diagnostics.exporting") : t("settings:diagnostics.export")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
