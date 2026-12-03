import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";

export type ProjectFileWireSaved = {
  readonly path: string;
  readonly revision: number;
  readonly fingerprint: DocumentFingerprint;
  readonly sizeBytes: number;
  readonly missingFiles?: readonly string[];
};
