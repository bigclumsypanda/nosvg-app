import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";

import type { StartupStatus } from "../Types/StartupStatus";
import type { StartupError } from "./StartupError";

export interface StartupResult
{
  readonly status: StartupStatus;
  readonly appInfo?: AppMetadata;
  readonly health?: AppHealth;
  readonly error?: StartupError;
}
