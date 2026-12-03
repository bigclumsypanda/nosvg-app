import { useEffect, useMemo, useState } from "react";

import { INSPECTOR_STATUS_NOTICE_MS } from "../../Models/Editor/Inspector/Config/InspectorStatusTiming";
import type { ProjectStatusNotices } from "./Interfaces/ProjectStatusNotices";

export function useProjectStatusNotices(): ProjectStatusNotices
{
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (notice === null) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(null), INSPECTOR_STATUS_NOTICE_MS);

    return () => window.clearTimeout(timer);
  }, [notice]);

  return useMemo(() => ({ notice, error, showNotice: setNotice, showError: setError }), [error, notice]);
}
