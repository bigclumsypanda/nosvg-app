import { useTranslation } from "react-i18next";

import type { ExportProgress } from "@/Application/Documents/Interfaces/ExportProgress";
import { Progress } from "@/Views/Components/Ui/progress";
import { ExportProgressPresenter } from "@/Views/Models/Editor/Export/Models/ExportProgressPresenter";

export function ExportProgressPanel({ progress, finished }: { readonly progress: ExportProgress | null; readonly finished: boolean })
{
  const { t } = useTranslation("editor");
  const percent = ExportProgressPresenter.percent(progress, finished);
  let label = t("exportDialog.stages.starting");

  if (finished) {
    label = t("exportDialog.stages.done");
  } else if (progress !== null) {
    label = t(`exportDialog.stages.${progress.stage}`);
  }

  return (
    <div className="flex flex-col gap-1.5" data-testid="export-progress">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span aria-live="polite" className="min-w-0 truncate text-muted-foreground">
          {label}
        </span>
        <span className="shrink-0 font-medium tabular-nums">{percent}%</span>
      </div>
      <Progress aria-label={t("exportDialog.progressLabel")} className="h-1.5" value={percent} />
    </div>
  );
}
