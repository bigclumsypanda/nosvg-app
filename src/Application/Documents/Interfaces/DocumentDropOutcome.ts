import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";

import type { DropTransferRequest } from "./DropTransferRequest";

export interface DocumentDropOutcome
{
  readonly action: "opened" | "imported" | "already-open" | "transfer-required" | "references" | "none";
  readonly session: EditorSession | null;
  readonly transferRequests: readonly DropTransferRequest[];
  readonly referencePaths: readonly string[];
  readonly queuedNames: readonly string[];
  readonly unsupportedNames: readonly string[];
}
