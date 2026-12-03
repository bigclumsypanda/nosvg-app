import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";

export interface SaveDocumentResult
{
  readonly path: string;
  readonly sizeBytes: number;
  readonly revision: number;
  readonly fingerprint: DocumentFingerprint;
}
