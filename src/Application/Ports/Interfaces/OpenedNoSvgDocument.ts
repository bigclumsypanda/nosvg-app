import type { DocumentFingerprint } from "@/Application/Ports/Interfaces/DocumentFingerprint";
import type { NoSvgOpenDocument } from "@/Application/Ports/Interfaces/NoSvgOpenDocument";
import type { OpenMode } from "@/Domain/Document/Types/OpenMode";

export interface OpenedNoSvgDocument
{
  readonly path: string;
  readonly mode: OpenMode;
  readonly document: NoSvgOpenDocument;
  readonly fingerprint: DocumentFingerprint;
}
