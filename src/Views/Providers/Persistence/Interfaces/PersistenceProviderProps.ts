import type { ReactNode } from "react";

import type { DatabaseService } from "@/Application/Persistence/Interfaces/DatabaseService";

export interface PersistenceProviderProps
{
  readonly persistence: DatabaseService;
  readonly children: ReactNode;
}
