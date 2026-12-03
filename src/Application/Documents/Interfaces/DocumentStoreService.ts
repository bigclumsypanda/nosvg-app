import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { OpenedNoSvgDocument } from "@/Application/Ports/Interfaces/OpenedNoSvgDocument";
import type { PickedPath } from "@/Application/Ports/Interfaces/PickedPath";
import type { SaveState } from "@/Domain/Document/Interfaces/SaveState";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";

import type { DocumentSnapshot } from "./DocumentSnapshot";
import type { SaveOutcome } from "./SaveOutcome";

export interface DocumentStoreService
{
  pickOpenDocument(): Promise<PickedPath | null>;
  openDocument(path: string): Promise<OpenedNoSvgDocument>;
  readSvgDocument(path: string): Promise<string>;
  registerDocument(id: DocumentId, path: string | null, persistedRevision: number, fingerprint: DocumentFingerprint | null): void;
  noteEdit(id: DocumentId, currentRevision: number): void;
  getFingerprint(id: DocumentId): DocumentFingerprint | null;
  saveDocument(snapshot: DocumentSnapshot): Promise<SaveOutcome>;
  saveAsDocument(snapshot: DocumentSnapshot, options?: { readonly suggestedName?: string; readonly suggestedDirectory?: string }): Promise<SaveOutcome | null>;
  canonicalPath(id: DocumentId): string | null;
  getSaveState(id: DocumentId): SaveState;
}
