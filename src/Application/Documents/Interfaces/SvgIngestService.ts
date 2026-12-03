import type { IngestResult } from "./IngestResult";
import type { SanitizeOptions } from "./SanitizeOptions";

export interface SvgIngestService
{
  ingestDocument(svg: string): Promise<IngestResult>;
  sanitizeFragment(xml: string, options?: SanitizeOptions): string;
  sanitizeDocument(svg: string, options?: SanitizeOptions): string;
}
