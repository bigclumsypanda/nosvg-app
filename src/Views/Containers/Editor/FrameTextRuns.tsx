import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import type { FrameTextRunsProps } from "@/Views/Models/Editor/Text/Interfaces/FrameTextRunsProps";
import { TextRunGroupCollector } from "@/Views/Models/Editor/Text/Models/TextRunGroupCollector";

import { InspectorSection } from "../../Components/Editor/InspectorSection";
import { LayerGroupHeading } from "../../Components/Editor/LayerGroupHeading";
import { TextRunList } from "./TextRunList";

export function FrameTextRuns({ session, roots }: FrameTextRunsProps)
{
  const { t } = useTranslation("editor");
  const artwork = session.engine.treeState().artwork;
  const groups = useMemo(() => TextRunGroupCollector.collect(artwork, roots), [artwork, roots]);

  if (groups.length === 0) {
    return null;
  }

  return (
    <InspectorSection description={t("text.frameDescription")} testId="inspector-frame-text" title={t("text.title")}>
      <div className="flex min-w-0 flex-col gap-2">
        {groups.map((group) => (
          <div key={group.node.id} className="flex min-w-0 flex-col gap-1.5 border-t pt-1.5 first:border-t-0 first:pt-0" data-testid={`text-group-${group.node.id}`}>
            <LayerGroupHeading count={group.runs.length} name={group.node.name} />
            <TextRunList layerId={group.node.id} runs={group.runs} session={session} />
          </div>
        ))}
      </div>
    </InspectorSection>
  );
}
