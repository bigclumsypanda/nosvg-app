import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";

export class GestureCoalescer
{
  static coalesce(ops: readonly DocumentOperation[]): DocumentOperation[]
  {
    const out: DocumentOperation[] = [];

    for (const op of ops) {
      const key = GestureCoalescer.coalesceKey(op);

      if (key === null) {
        out.push(op);
        continue;
      }

      const existing = out.findIndex((candidate) => GestureCoalescer.coalesceKey(candidate) === key);

      if (existing < 0) {
        out.push(op);
      } else {
        out[existing] = op;
      }
    }

    return out;
  }

  private static coalesceKey(op: DocumentOperation): string | null
  {
    // Only last-wins updates may be coalesced; structural ops are not last-wins (two adds both exist; delete + re-add differs).
    switch (op.type) {
      case "set_transform":
        return `set_transform:${op.targetId}`;
      case "set_property":
        return `set_property:${op.targetId}:${op.attribute}`;
      case "set_visibility":
        return `set_visibility:${op.targetId}`;
      case "set_parameter":
        return `set_parameter:${op.layerId}:${op.parameterId}`;
      default:
        return null;
    }
  }
}
