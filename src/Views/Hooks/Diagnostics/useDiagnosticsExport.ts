import { useState } from "react";

import { DiagnosticsService } from "@/Application/Diagnostics/Models/DiagnosticsService";
import { StructuredLoggerFactory } from "@/Application/Diagnostics/Models/StructuredLoggerFactory";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { usePreferences } from "@/Views/Providers/Preferences/preferences-context";

export type DiagnosticsExportState = "idle" | "exporting" | "exported" | "failed";

export function useDiagnosticsExport(bridge: NativeBridge | undefined, providerRegistry: PiProviderRegistry | undefined): {
  readonly exportState: DiagnosticsExportState;
  readonly exportDiagnostics: () => void;
}
{
  const preferences = usePreferences();
  const [exportState, setExportState] = useState<DiagnosticsExportState>("idle");

  const exportDiagnostics = (): void => {
    if (bridge === undefined) {
      return;
    }

    setExportState("exporting");

    void DiagnosticsService.exportBundle({ bridge, preferences, providerRegistry }).then((selected) => {
      setExportState(selected === null ? "idle" : "exported");
    }).catch((error: unknown) => {
      setExportState("failed");
      StructuredLoggerFactory.applicationLogger.error("diagnostics.export_failed", error);
    });
  };

  return { exportState, exportDiagnostics };
}
