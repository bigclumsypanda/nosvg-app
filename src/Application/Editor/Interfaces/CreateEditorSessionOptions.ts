import type { DocumentStoreService } from "@/Application/Documents/Interfaces/DocumentStoreService";
import type { RecoveryService } from "@/Application/Persistence/Interfaces/RecoveryService";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { EditorSessionMetadata } from "./EditorSessionMetadata";

export interface CreateEditorSessionOptions
{
  readonly documentId: DocumentId;
  readonly engine: TransactionEngine;
  readonly store: DocumentStoreService;
  readonly path: string | null;
  readonly metadata: EditorSessionMetadata;
  readonly recovery?: RecoveryService;
  readonly onDispose?: () => void;
  readonly undoRedo?: {
    readonly canUndo: boolean;
    readonly canRedo: boolean;
    undo(): void;
    redo(): void;
  };
}
