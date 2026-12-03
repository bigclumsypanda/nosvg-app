import type { AppUpdateCheck } from "../Types/AppUpdateCheck";
import type { AppUpdateDownloadProgress } from "./AppUpdateDownloadProgress";

export interface AppUpdatePort
{
  checkForAppUpdate(): Promise<AppUpdateCheck>;
  downloadAppUpdate(onProgress: (progress: AppUpdateDownloadProgress) => void): Promise<void>;
  installAppUpdate(): Promise<void>;
}
