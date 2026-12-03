import { invoke } from "@tauri-apps/api/core";

import { NativeErrorMapper } from "@/Application/Errors/NativeErrorMapper";
import type { AppDataPort } from "@/Application/Ports/Interfaces/AppDataPort";
import type { AppDataReadResult } from "@/Application/Ports/Interfaces/AppDataReadResult";
import type { AppDataWriteResult } from "@/Application/Ports/Interfaces/AppDataWriteResult";

export class AppDataAdapter
{
  static create(): AppDataPort
  {
    return {
      async readTextFile(relativePath: string): Promise<AppDataReadResult>
      {
        try {
          return await invoke<AppDataReadResult>("appdata.read_file", {
            request: { relativePath },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },

      async writeTextFile(relativePath: string, content: string): Promise<AppDataWriteResult>
      {
        try {
          return await invoke<AppDataWriteResult>("appdata.write_file", {
            request: { relativePath, content },
          });
        } catch (error) {
          throw NativeErrorMapper.fromPayload(error);
        }
      },
    };
  }
}
