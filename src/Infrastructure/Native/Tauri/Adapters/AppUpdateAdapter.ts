import { Channel, invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { AppUpdateDownloadProgress } from "@/Application/Ports/Interfaces/AppUpdateDownloadProgress";
import type { AppUpdatePort } from "@/Application/Ports/Interfaces/AppUpdatePort";
import type { AppUpdateCheck } from "@/Application/Ports/Types/AppUpdateCheck";

import { AppUpdateWire } from "../Models/AppUpdateWire";

export class AppUpdateAdapter
{
  static create(): AppUpdatePort
  {
    return {
      async checkForAppUpdate(): Promise<AppUpdateCheck>
      {
        return AppUpdateWire.toCheck(await AppUpdateAdapter.call("app.update_check"));
      },

      async downloadAppUpdate(onProgress: (progress: AppUpdateDownloadProgress) => void): Promise<void>
      {
        const channel = new Channel<unknown>((message) => {
          const progress = AppUpdateWire.toProgress(message);

          if (progress !== null) {
            onProgress(progress);
          }
        });

        await AppUpdateAdapter.call("app.update_download", { onProgress: channel });
      },

      async installAppUpdate(): Promise<void>
      {
        await AppUpdateAdapter.call("app.update_install");
      },
    };
  }

  private static async call(command: string, args?: Record<string, unknown>): Promise<unknown>
  {
    try {
      return await invoke<unknown>(command, args);
    } catch (error) {
      throw NativeErrorMapper.fromPayload(error);
    }
  }
}
