import type { AgentLibraryEntryKind } from "../Types/AgentLibraryEntryKind";
import type { AgentLibraryRecord } from "./AgentLibraryRecord";

export interface AgentLibraryRepository
{
  list(kind: AgentLibraryEntryKind): Promise<readonly AgentLibraryRecord[]>;
  put(record: AgentLibraryRecord): Promise<void>;
  remove(kind: AgentLibraryEntryKind, id: string): Promise<void>;
}
