import type { EditObject } from "@/Domain/Editing/Interfaces/EditObject";

import type { DrawingObjectRow } from "../Interfaces/DrawingObjectRow";

export class DrawingObjectRows
{
  static flatten(objects: readonly EditObject[], collapsed: ReadonlySet<string>, depth = 0): readonly DrawingObjectRow[]
  {
    return objects.flatMap((object) => [{ object, depth }, ...(collapsed.has(object.key) ? [] : DrawingObjectRows.flatten(object.children, collapsed, depth + 1))]);
  }

  static groupsFor(objects: readonly EditObject[], key: string): readonly DrawingObjectRow[]
  {
    return objects.flatMap((object) => {
      if (object.key === key) {
        return [];
      }

      const nested = DrawingObjectRows.groupsFor(object.children, key).map((row) => ({ ...row, depth: row.depth + 1 }));

      return object.kind === "group" ? [{ object, depth: 0 }, ...nested] : nested;
    });
  }
}
