import { Frame } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";
import type { FrameSize } from "@/Domain/Project/Interfaces/FrameSize";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { NewFrameSize } from "@/Domain/Project/Models/NewFrameSize";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Input } from "@/Views/Components/Ui/input";

type Side = keyof FrameSize;

export function ProjectNewFrameSizeSection({
  projectFile,
  projectFiles,
  onProjectChange,
  onNotice,
}: {
  readonly projectFile: ProjectFile;
  readonly projectFiles: OpenProjectFileService;
  readonly onProjectChange: (project: ProjectFile) => void;
  readonly onNotice: (message: string | null) => void;
})
{
  const { t } = useTranslation();
  const stored = NewFrameSize.of(projectFile);
  const [draft, setDraft] = useState({ width: String(stored.width), height: String(stored.height) });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft({ width: String(stored.width), height: String(stored.height) });
  }, [stored.width, stored.height]);

  const commit = (): void => {
    const size = { width: Number(draft.width), height: Number(draft.height) };

    if (size.width === stored.width && size.height === stored.height) {
      setError(null);

      return;
    }

    if (!NewFrameSize.isDimension(size.width) || !NewFrameSize.isDimension(size.height)) {
      setError(t("project:newFrameSize.invalid", { min: PROJECT_LIMITS.minFrameSize, max: PROJECT_LIMITS.maxFrameSize }));

      return;
    }

    const coordinator = projectFiles.coordinator();

    if (coordinator === null) {
      setError(t("project:settingsNoProject"));

      return;
    }

    coordinator.commitMetadata(NewFrameSize.withSize(coordinator.state, size, new Date().toISOString()), "Change new frame size", "project.newFrameSize");
    onProjectChange(coordinator.state);
    setError(null);
    onNotice(t("project:settingsSaved"));
  };

  const renderSide = (side: Side): ReactNode => (
    <label className="flex min-w-0 flex-1 flex-col gap-1" htmlFor={`project-new-frame-${side}`}>
      {t(`project:newFrameSize.${side}`)}
      <Input
        aria-invalid={error !== null || undefined}
        className="h-7 text-xs md:text-xs"
        id={`project-new-frame-${side}`}
        inputMode="numeric"
        max={PROJECT_LIMITS.maxFrameSize}
        min={PROJECT_LIMITS.minFrameSize}
        step={1}
        type="number"
        value={draft[side]}
        onBlur={commit}
        onChange={(event) => {
          setDraft({ ...draft, [side]: event.target.value });
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }
        }}
      />
    </label>
  );

  return (
    <PageSection icon={Frame} description={t("project:newFrameSize.description")} testId="project-new-frame-size" title={t("project:newFrameSize.title")}>
      <div className="flex gap-3">
        {renderSide("width")}
        {renderSide("height")}
      </div>
      {error !== null && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </PageSection>
  );
}
