import { FolderCog } from "lucide-react";
import { useTranslation } from "react-i18next";

import type { ClipboardImage } from "@/Application/Ports/Interfaces/ClipboardImage";
import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import type { ProjectReferenceLibraryService } from "@/Application/Projects/References/Models/ProjectReferenceLibraryService";
import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";
import { WorkspacePage } from "@/Views/Components/Editor/Workspace/WorkspacePage";

import { useProjectStatusNotices } from "../../Hooks/Projects/useProjectStatusNotices";
import { ProjectNameSection } from "./ProjectNameSection";
import { ProjectNewFrameSizeSection } from "./ProjectNewFrameSizeSection";
import { ProjectReferencesSection } from "./ProjectReferencesSection";
import { ProjectSortingLayersSection } from "./ProjectSortingLayersSection";
import { ProjectStatusMessages } from "./ProjectStatusMessages";

export interface ProjectSettingsPageProps
{
  readonly projectFile: ProjectFile;
  readonly projectFiles: OpenProjectFileService;
  readonly referenceLibrary: ProjectReferenceLibraryService;
  readonly readClipboardImage?: () => Promise<ClipboardImage | null>;
  readonly onProjectChange: (project: ProjectFile) => void;
}

export function ProjectSettingsPage({ projectFile, projectFiles, referenceLibrary, readClipboardImage, onProjectChange }: ProjectSettingsPageProps)
{
  const { t } = useTranslation("home");
  const status = useProjectStatusNotices();

  return (
    <WorkspacePage
      layout="sections"
      header={{ title: t("shell.pages.project.title"), description: t("shell.pages.project.description"), icon: FolderCog }}
      footer={<ProjectStatusMessages status={status} />}
      testId="project-settings-panel"
    >
      <ProjectNameSection projectFile={projectFile} projectFiles={projectFiles} onNotice={status.showNotice} onProjectChange={onProjectChange} />
      <ProjectNewFrameSizeSection projectFile={projectFile} projectFiles={projectFiles} onNotice={status.showNotice} onProjectChange={onProjectChange} />
      <ProjectSortingLayersSection projectFile={projectFile} projectFiles={projectFiles} onProjectChange={onProjectChange} onNotice={status.showNotice} onError={status.showError} />
      <ProjectReferencesSection
        revision={projectFile}
        service={referenceLibrary}
        readClipboardImage={readClipboardImage}
        onNotice={status.showNotice}
        onError={status.showError}
      />
    </WorkspacePage>
  );
}
