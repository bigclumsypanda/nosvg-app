import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { OpenProjectFileService } from "@/Application/Projects/ProjectFiles/Interfaces/OpenProjectFileService";
import { useNotifications } from "@/Views/Providers/Notifications/notifications-context";

import { NO_MISSING_FILES } from "./Config/MissingProjectFilesConfig";
import type { MissingProjectFiles } from "./Interfaces/MissingProjectFiles";

export function useMissingProjectFiles(projectFiles: OpenProjectFileService): readonly string[]
{
  const { t } = useTranslation("editor");
  const { notify } = useNotifications();
  const [missing, setMissing] = useState<MissingProjectFiles>(NO_MISSING_FILES);
  const announced = useRef<MissingProjectFiles>(NO_MISSING_FILES);

  useEffect(() =>
    projectFiles.subscribe((event) => {
      if (event.type !== "project-persisted") {
        return;
      }

      const project = projectFiles.current();
      const ids = new Set(event.missingFiles ?? []);
      const next = { projectId: project?.id ?? null, names: (project?.files ?? []).filter((file) => ids.has(file.id)).map((file) => file.name) };
      const previous = announced.current;
      const unchanged = previous.projectId === next.projectId && previous.names.join("\n") === next.names.join("\n");

      if (unchanged) {
        return;
      }

      announced.current = next;
      setMissing(next);

      if (next.names.length > 0) {
        notify(t("persistence.missingFilesNotice", { count: next.names.length, names: next.names.join(", ") }), { tone: "error" });
      }
    }), [notify, projectFiles, t]);

  const currentId = projectFiles.current()?.id ?? null;

  return missing.projectId === currentId ? missing.names : [];
}
