import type { EditObject } from "@/Domain/Editing/Interfaces/EditObject";

export interface DrawingObjectRow
{
  readonly object: EditObject;
  readonly depth: number;
}
