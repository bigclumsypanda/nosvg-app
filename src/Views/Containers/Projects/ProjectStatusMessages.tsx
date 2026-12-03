import { useTranslation } from "react-i18next";

import { InspectorStatusMessage } from "@/Views/Components/Editor/InspectorStatusMessage";

import type { ProjectStatusNotices } from "../../Hooks/Projects/Interfaces/ProjectStatusNotices";

export function ProjectStatusMessages({ status }: { readonly status: ProjectStatusNotices })
{
  const { t } = useTranslation();

  if (status.notice === null && status.error === null) {
    return null;
  }

  return (
    <div className="sticky bottom-0 mt-auto flex flex-col gap-1 p-2">
      {status.error !== null && <InspectorStatusMessage dismissLabel={t("project:dismiss")} message={status.error} tone="error" onDismiss={() => status.showError(null)} />}
      {status.notice !== null && <InspectorStatusMessage dismissLabel={t("project:dismiss")} message={status.notice} tone="notice" onDismiss={() => status.showNotice(null)} />}
    </div>
  );
}
