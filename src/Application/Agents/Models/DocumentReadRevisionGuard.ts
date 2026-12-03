import { DocumentReadFailures } from "./DocumentReadFailures";

export class DocumentReadRevisionGuard
{
  static checkExpectedRevision(input: Record<string, unknown>, current: number): { ok: false; error: string; conflict: true } | null
  {
    const expected = input["expectedRevision"];

    if (expected === undefined) {
      return null;
    }

    if (typeof expected === "number" && Number.isSafeInteger(expected) && expected !== current) {
      return DocumentReadFailures.staleRevision(expected, current);
    }

    return null;
  }
}
