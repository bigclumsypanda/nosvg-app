import { useCallback, useEffect, useState } from "react";

import type { StartupResult } from "@/Application/Bootstrap/Interfaces/StartupResult";
import { StartupService } from "@/Application/Bootstrap/Models/StartupService";
import type { NativeBridge } from "@/Application/Ports/Interfaces/NativeBridge";

import type { StartupState } from "@/Views/Layouts/Bootstrap/Interfaces/StartupState";

export function useStartup(bridge: NativeBridge): StartupState
{
  const [result, setResult] = useState<StartupResult>({ status: "starting" });

  const run = useCallback(() => {
    setResult({ status: "starting" });
    void StartupService.run(bridge).then(setResult);
  }, [bridge]);

  useEffect(() => {
    run();
  }, [run]);

  return { ...result, retry: run };
}
