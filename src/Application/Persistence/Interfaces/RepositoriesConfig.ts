import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";

import type { RepositoryContext } from "./RepositoryContext";

export interface RepositoriesConfig
{
  readonly port: DatabasePort;
  readonly guards: Pick<RepositoryContext, "assertUsable" | "assertWritable">;
  readonly onChanged?: () => void;
}
