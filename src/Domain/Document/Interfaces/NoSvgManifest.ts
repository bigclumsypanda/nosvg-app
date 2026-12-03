import type { CanvasPrefs } from "./CanvasPrefs";
import type { DocumentInfo } from "./DocumentInfo";
import type { ExportPrefs } from "./ExportPrefs";
import type { FormatInfo } from "./FormatInfo";
import type { LayerMetadata } from "./LayerMetadata";

export interface NoSvgManifest
{
  format: FormatInfo;
  document: DocumentInfo;
  canvas: CanvasPrefs;
  layers: Readonly<Record<string, LayerMetadata>>;
  references?: Array<{
    name: string;
    mediaType: string;
    sha256: string;
    role?: string;
    description?: string;
  }>;
  aiNotes?: { summary?: string; updatedAt?: string };
  features?: { flags: Record<string, boolean>; capabilities: string[] };
  export?: ExportPrefs;
}
