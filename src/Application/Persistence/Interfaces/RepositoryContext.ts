import type { DatabasePort } from "@/Application/Ports/Interfaces/DatabasePort";

export interface RepositoryContext
{
  readonly port: DatabasePort;
  readonly assertUsable: () => void;
  readonly assertWritable: () => void;
  readonly onChanged: () => void;
}
