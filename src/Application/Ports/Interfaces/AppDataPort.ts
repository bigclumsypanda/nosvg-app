import type { AppDataReadResult } from "@/Application/Ports/Interfaces/AppDataReadResult";
import type { AppDataWriteResult } from "@/Application/Ports/Interfaces/AppDataWriteResult";

export interface AppDataPort
{
  readTextFile(relativePath: string): Promise<AppDataReadResult>;
  writeTextFile(relativePath: string, content: string): Promise<AppDataWriteResult>;
}
