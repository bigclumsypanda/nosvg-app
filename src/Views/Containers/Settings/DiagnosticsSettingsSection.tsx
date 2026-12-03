import { Download, LifeBuoy } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";
import type { PiProviderRegistry } from "@/Application/Providers/Pi/Interfaces/PiProviderRegistry";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Button } from "@/Views/Components/Ui/button";
import { useDiagnosticsExport } from "@/Views/Hooks/Diagnostics/useDiagnosticsExport";

export function DiagnosticsSettingsSection({ bridge, providerRegistry }: { readonly bridge: NativeBridge; readonly providerRegistry?: PiProviderRegistry })
{
  const { t } = useTranslation();
  const { exportState, exportDiagnostics } = useDiagnosticsExport(bridge, providerRegistry);

  return (
    <PageSection
      actions={
        <Button data-testid="settings-export-diagnostics" disabled={exportState === "exporting"} size="sm" type="button" variant="outline" onClick={() => void exportDiagnostics()}>
          <Download aria-hidden="true" className="size-3.5" />
          {exportState === "exporting" ? t("settings:diagnostics.exporting") : t("settings:diagnostics.export")}
        </Button>
      }
      description={t("settings:diagnostics.description")}
      icon={LifeBuoy}
      title={t("settings:diagnostics.title")}
    >
      {exportState === "exported" && (
        <p className="text-sm text-muted-foreground" role="status">
          {t("settings:diagnostics.exported")}
        </p>
      )}
      {exportState === "failed" && (
        <p className="text-sm text-destructive" role="alert">
          {t("settings:diagnostics.failed")}
        </p>
      )}
    </PageSection>
  );
}
