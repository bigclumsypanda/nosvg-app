import type { AgentLibraryRecord } from "@/Application/Persistence/Interfaces/AgentLibraryRecord";
import type { AgentLibraryRepository } from "@/Application/Persistence/Interfaces/AgentLibraryRepository";
import type { AgentLibraryEntryKind } from "@/Application/Persistence/Types/AgentLibraryEntryKind";

export class InMemoryAgentLibraryRepository implements AgentLibraryRepository
{
  readonly rows = new Map<string, AgentLibraryRecord>();

  list(kind: AgentLibraryEntryKind): Promise<readonly AgentLibraryRecord[]>
  {
    return Promise.resolve([...this.rows.values()].filter((row) => row.kind === kind));
  }

  put(record: AgentLibraryRecord): Promise<void>
  {
    this.rows.set(`${record.kind}:${record.id}`, record);

    return Promise.resolve();
  }

  remove(kind: AgentLibraryEntryKind, id: string): Promise<void>
  {
    this.rows.delete(`${kind}:${id}`);

    return Promise.resolve();
  }
}
