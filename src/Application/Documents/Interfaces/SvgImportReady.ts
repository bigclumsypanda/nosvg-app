import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import type { DocumentId } from "@/Domain/Document/Types/DocumentId";

import type { SvgImportSummary } from "./SvgImportSummary";

export interface SvgImportReady
{
  readonly status: "ready";
  readonly documentId: DocumentId;
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
  readonly summary: SvgImportSummary;
}
