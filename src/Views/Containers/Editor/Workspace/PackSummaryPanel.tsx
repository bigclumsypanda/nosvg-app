import { useTranslation } from "react-i18next";

import type { Pack } from "@/Domain/Project/Interfaces/Pack";
import { InspectorSection } from "@/Views/Components/Editor/InspectorSection";
import { Button } from "@/Views/Components/Ui/button";

export function PackSummaryPanel({ pack, frameCount, onOpenProjectSettings }: {
  readonly pack: Pack;
  readonly frameCount: number;
  readonly onOpenProjectSettings: () => void;
})
{
  const { t } = useTranslation("editor");

  return (
    <div data-testid="pack-summary-panel">
      <InspectorSection description={t("workspace.packSummaryDescription", { count: frameCount })} title={t("workspace.packSummaryTitle")}>
        <p className="text-xs text-muted-foreground">{pack.name}</p>
        <Button className="h-7 w-full px-2 text-xs" type="button" variant="outline" onClick={onOpenProjectSettings}>
          {t("workspace.openPackSettings")}
        </Button>
      </InspectorSection>
    </div>
  );
}
