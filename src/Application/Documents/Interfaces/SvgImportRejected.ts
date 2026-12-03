import type { IngestResult } from "./IngestResult";

export interface SvgImportRejected
{
  readonly status: "rejected";
  readonly errors: IngestResult["errors"];
  readonly warnings: readonly string[];
}
