import type { ChatToolKind } from "../Types/ChatToolKind";
import type { ChatToolStatus } from "../Types/ChatToolStatus";
import type { ChatToolFile } from "./ChatToolFile";
import type { ChatToolImagePreview } from "./ChatToolImagePreview";
import type { ChatToolReferencePreview } from "./ChatToolReferencePreview";

export interface PersistedToolRow
{
  readonly toolCallId: string;
  readonly toolName: string;
  readonly kind: ChatToolKind;
  readonly status: ChatToolStatus;
  readonly input?: string | null;
  readonly output?: string | null;
  readonly summary: string | null;
  readonly detail: string | null;
  readonly revision: number | null;
  readonly operationId: string | null;
  readonly durationMs: number | null;
  readonly affectedIds?: readonly string[];
  readonly preview?: ChatToolImagePreview | null;
  readonly referencePreview?: ChatToolReferencePreview | null;
  readonly files?: readonly ChatToolFile[];
}
