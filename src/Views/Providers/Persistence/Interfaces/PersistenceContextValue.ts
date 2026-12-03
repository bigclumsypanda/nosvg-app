import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";
import type { PersistenceState } from "@/Application/Persistence/Interfaces/PersistenceState";

export interface PersistenceContextValue
{
  readonly persistence: DatabaseService;
  readonly state: PersistenceState;
}
