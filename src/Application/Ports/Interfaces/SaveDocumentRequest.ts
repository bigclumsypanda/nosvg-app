import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface SaveDocumentRequest
{
  readonly path: string;
  readonly revision: number;
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
  readonly expectedFingerprint: DocumentFingerprint | null;
}
