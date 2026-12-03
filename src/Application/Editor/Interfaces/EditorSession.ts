import type { DocumentStoreService } from "@/Application/Documents/Interfaces/DocumentStoreService";
import type { SaveOutcome } from "@/Application/Documents/Interfaces/SaveOutcome";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";
import type { TransactionEngine } from "@/Domain/Transactions/Engine/Models/TransactionEngine";

import type { EditorPersistenceCommand } from "../Types/EditorPersistenceCommand";
import type { EditorSessionMetadata } from "./EditorSessionMetadata";

export interface EditorSession
{
  readonly documentId: DocumentId;
  readonly engine: TransactionEngine;
  readonly metadata: EditorSessionMetadata;
  readonly title: string;
  readonly path: string | null;
  readonly canSave: boolean;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly saveState: ReturnType<DocumentStoreService["getSaveState"]>;
  readonly disposed: boolean;
  subscribe(listener: () => void): () => void;
  execute(command: EditorPersistenceCommand): Promise<SaveOutcome | null | void>;
  saveAs(options?: {
    readonly suggestedName?: string;
    readonly suggestedDirectory?: string;
  }): Promise<SaveOutcome | null>;
  dispose(): void;
}
