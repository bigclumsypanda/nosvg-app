import type { SvgGatePort } from "@/Application/Ports/Interfaces/SvgGatePort";

import type { SvgSanitizeError } from "./SvgSanitizeError";
import type { SvgSanitizeWarning } from "./SvgSanitizeWarning";

export interface IngestResult
{
  readonly svg: string;
  readonly warnings: readonly SvgSanitizeWarning[];
  readonly errors: readonly SvgSanitizeError[];
  readonly compat: Awaited<ReturnType<SvgGatePort["compatGate"]>> | null;
}
