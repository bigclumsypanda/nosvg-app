import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { AppHealth } from "@/Application/Ports/Interfaces/AppHealth";
import type { AppMetadata } from "@/Application/Ports/Interfaces/AppMetadata";
import type { ExternalOpenEvent } from "@/Application/Ports/Interfaces/ExternalOpenEvent";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { ExternalOpenListener } from "@/Application/Ports/Types/ExternalOpenListener";

import { CLOSE_FLUSH_TIMEOUT_MS, MAX_EXTERNAL_OPEN_ARGUMENT_LENGTH, MAX_EXTERNAL_OPEN_ARGUMENTS } from "../Config/AppLifecycleConfig";
import type { AppLifecycleAdapterPort } from "../Interfaces/AppLifecycleAdapterPort";

export class AppLifecycleAdapter
{
  static create(): AppLifecycleAdapterPort
  {
    return {
      async getAppMetadata(): Promise<AppMetadata>
      {
        try {
          return await invoke<AppMetadata>("app.metadata");
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async getAppHealth(): Promise<AppHealth>
      {
        try {
          return await invoke<AppHealth>("app.health");
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async exportDiagnostics(content: string, suggestedName?: string): Promise<PickedPath | null>
      {
        try {
          return await invoke<PickedPath | null>("diagnostics.export_bundle", {
            request: {
              content,
              suggestedName: suggestedName ?? null,
            },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async listenForExternalOpens(listener: ExternalOpenListener): Promise<() => void>
      {
        const buffered: ExternalOpenEvent[] = [];
        let replayComplete = false;

        const unlisten = await listen<unknown>("nosvg://external-open", (event) => {
          const payload = AppLifecycleAdapter.toExternalOpenEvent(event.payload);

          if (payload === null) {
            return;
          }

          if (replayComplete) {
            listener(payload);
          } else {
            buffered.push(payload);
          }
        });

        try {
          const startupEvents = await invoke<unknown[]>("app.external_open_ready");

          for (const event of startupEvents) {
            const payload = AppLifecycleAdapter.toExternalOpenEvent(event);

            if (payload !== null) {
              listener(payload);
            }
          }
        } catch (error) {
          unlisten();
          throw NativeErrorMapper.fromPayload(error);
        }

        replayComplete = true;

        for (const payload of buffered) {
          listener(payload);
        }

        buffered.length = 0;

        return unlisten;
      },

      async listenForCloseRequested(handler: () => Promise<void>): Promise<() => void>
      {
        const appWindow = getCurrentWindow();

        return appWindow.onCloseRequested(async (event) => {
          event.preventDefault();

          try {
            await AppLifecycleAdapter.withTimeout(handler(), CLOSE_FLUSH_TIMEOUT_MS);
          } catch (error) {
            console.warn("[nosvg] close-time autosave flush did not complete cleanly:", error instanceof Error ? error.message : String(error));
          } finally {
            await appWindow.destroy();
          }
        });
      },
    };
  }

  private static withTimeout(task: Promise<void>, timeoutMs: number): Promise<void>
  {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`close flush exceeded ${timeoutMs}ms`)), timeoutMs);

      task.then(() => {
        clearTimeout(timer);
        resolve();
      }, (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      });
    });
  }

  private static toExternalOpenEvent(value: unknown): ExternalOpenEvent | null
  {
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;
    const args = record["args"];
    const cwd = record["cwd"];

    if (
      !Array.isArray(args)
      || args.length > MAX_EXTERNAL_OPEN_ARGUMENTS
      || !args.every((argument): argument is string => typeof argument === "string" && argument.length <= MAX_EXTERNAL_OPEN_ARGUMENT_LENGTH)
      || typeof cwd !== "string"
      || cwd.length > MAX_EXTERNAL_OPEN_ARGUMENT_LENGTH
    ) {
      return null;
    }

    return { args, cwd };
  }
}
