import type { SqlValue } from "@/Application/Ports/Types/SqlValue";

export interface DatabaseStep
{
  readonly sql: string;
  readonly params?: readonly SqlValue[];
}
