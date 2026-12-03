import { FileText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { PROJECT_LIMITS } from "@/Domain/Project/Config/ProjectLimits";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { PageSection } from "@/Views/Components/App/PageSection";
import { Input } from "@/Views/Components/Ui/input";

export function ProjectNameSection({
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
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(projectFile.name);
  const [nameError, setNameError] = useState<string | null>(null);

  useEffect(() => {
    if (document.activeElement === nameInputRef.current) {
      return;
    }

    setName(projectFile.name);
  }, [projectFile]);

  const commitName = (): void => {
    const trimmedName = name.trim();

    if (trimmedName === projectFile.name) {
      setNameError(null);

      return;
    }

    if (trimmedName.length === 0 || trimmedName.length > PROJECT_LIMITS.maxNameLength) {
      setNameError(t("project:settingsNameInvalid"));

      return;
    }

    const coordinator = projectFiles.coordinator();

    if (coordinator === null) {
      setNameError(t("project:settingsNoProject"));

      return;
    }

    try {
      const next = { ...coordinator.state, name: trimmedName, updatedAt: new Date().toISOString() };
      coordinator.commitMetadata(next, "Rename project", "project.rename");
      onProjectChange(coordinator.state);
      setName(trimmedName);
      setNameError(null);
      onNotice(t("project:settingsSaved"));
    } catch (renameError) {
      console.error("[nosvg] project rename failed:", renameError);
      setNameError(t("project:errors.generic"));
    }
  };

  return (
    <PageSection icon={FileText} description={t("project:fields.nameDescription")} title={t("project:generalTitle")}>
      <label className="flex flex-col gap-1" htmlFor="project-settings-name">
        {t("project:fields.name")}
        <Input
          ref={nameInputRef}
          id="project-settings-name"
          aria-invalid={nameError !== null || undefined}
          className="h-7 text-xs md:text-xs"
          maxLength={PROJECT_LIMITS.maxNameLength}
          value={name}
          onBlur={commitName}
          onChange={(event) => {
            setName(event.target.value);
            setNameError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
        />
      </label>
      {nameError !== null && (
        <p className="text-xs text-destructive" role="alert">
          {nameError}
        </p>
      )}
    </PageSection>
  );
}
