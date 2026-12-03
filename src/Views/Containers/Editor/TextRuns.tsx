import { useTranslation } from "react-i18next";

import type { TextRunsProps } from "@/Views/Models/Editor/Text/Interfaces/TextRunsProps";

import { InspectorSection } from "../../Components/Editor/InspectorSection";
import { TextRunList } from "./TextRunList";

export function TextRuns({ session, layerId, runs }: TextRunsProps)
{
  const { t } = useTranslation("editor");

  if (runs.length === 0) {
    return null;
  }

  return (
    <InspectorSection description={t("text.description")} testId="inspector-text" title={t("text.title")}>
      <TextRunList layerId={layerId} runs={runs} session={session} />
    </InspectorSection>
  );
}
