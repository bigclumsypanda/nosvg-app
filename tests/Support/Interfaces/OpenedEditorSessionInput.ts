import type { DocumentStoreService } from "@/Application/Documents/Interfaces/DocumentStoreService";
import type { EditorDocumentReference } from "@/Application/Editor/Interfaces/EditorDocumentReference";
import type { EditorProjectContext } from "@/Application/Editor/Interfaces/EditorProjectContext";
import type { RecoveryService } from "@/Application/Persistence/Interfaces/RecoveryService";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";

export interface OpenedEditorSessionInput
{
  readonly documentId: DocumentId;
  readonly opened: OpenedNoSvgDocument;
  readonly store: DocumentStoreService;
  readonly project: EditorProjectContext | null;
  readonly navigation?: readonly EditorDocumentReference[];
  readonly recovery?: RecoveryService;
}
