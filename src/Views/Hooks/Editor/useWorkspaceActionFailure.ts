import { useState } from "react";
import { useTranslation } from "react-i18next";

import { WorkspaceNameError } from "@/Application/Projects/ProjectFiles/Models/WorkspaceNameError";
import { useEditLock } from "@/Views/Providers/EditLock/edit-lock-context";

export type WorkspaceActionFailure = {
  readonly failure: string | null;
  readonly run: (action: () => void) => void;
};

export function useWorkspaceActionFailure(): WorkspaceActionFailure
{
  const { t } = useTranslation("editor");
  const [failure, setFailure] = useState<string | null>(null);

  const { locked } = useEditLock();

  const run = (action: () => void): void => {
    if (locked) {
      setFailure(t("editLock.agentHint"));

      return;
    }

    setFailure(null);

    try {
      action();
    } catch (error) {
      if (error instanceof WorkspaceNameError) {
        setFailure(t("workspace.errors.invalidName"));

        return;
      }

      const reason = error instanceof Error ? error.message : String(error);
      setFailure(t("workspace.errors.failed", { reason }));
    }
  };

  return { failure, run };
}
