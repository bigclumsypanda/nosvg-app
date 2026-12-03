import type { AppUpdatePort } from "@/Application/Ports/Interfaces/AppUpdatePort";
import type { PreferencesService } from "@/Application/Preferences/Interfaces/PreferencesService";

export interface AppUpdateServiceDependencies
{
  readonly port: AppUpdatePort;
  readonly preferences: PreferencesService;
  readonly now?: () => number;
}
