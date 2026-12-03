import type { AgentLibraryEntryKind } from "../Types/AgentLibraryEntryKind";

export interface AgentLibraryRecord
{
  readonly kind: AgentLibraryEntryKind;
  readonly id: string;
  readonly value: string;
  readonly updatedAt: string;
}
