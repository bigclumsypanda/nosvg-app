import type { SvgImportSummary } from "@/Application/Documents/Interfaces/SvgImportSummary";
import type { OpenMode } from "@/Domain/Document/Types/OpenMode";

import type { EditorDocumentReference } from "./EditorDocumentReference";
import type { EditorProjectContext } from "./EditorProjectContext";

export interface EditorSessionMetadata
{
  readonly mode: OpenMode;
  readonly project: EditorProjectContext | null;
  readonly navigation: readonly EditorDocumentReference[];
  readonly importSummary?: SvgImportSummary;
}
