import { useTranslation } from "react-i18next";

import type { TextRun } from "@/Domain/Text/Interfaces/TextRun";
import type { TextRunEdit } from "@/Domain/Text/Interfaces/TextRunEdit";
import { TextRunEditor } from "@/Domain/Text/Models/TextRunEditor";
import { TextRunRow } from "@/Views/Components/Editor/Text/TextRunRow";
import { CanvasTextMeasurer } from "@/Views/Lib/Fonts/CanvasTextMeasurer";
import type { TextRunsProps } from "@/Views/Models/Editor/Text/Interfaces/TextRunsProps";

import { InspectorEditCoordinator } from "../../Models/Editor/Inspector/Models/InspectorEditCoordinator";

export function TextRunList({ session, layerId, runs }: TextRunsProps)
{
  const { t } = useTranslation("editor");

  const applyEdit = (run: TextRun, edit: TextRunEdit): void => {
    const operations = TextRunEditor.operations({ artwork: session.engine.treeState().artwork, layerId, run, edit, measurer: CanvasTextMeasurer.instance() });

    if (operations.length === 0) {
      return;
    }

    InspectorEditCoordinator.for(session.engine).submit({ operations, label: t("text.historyLabel") });
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      {runs.map((run, position) => (
        <TextRunRow
          key={run.id ?? `index-${run.index}`}
          ordinal={runs.length > 1 ? position + 1 : null}
          run={run}
          onEdit={applyEdit}
        />
      ))}
    </div>
  );
}
