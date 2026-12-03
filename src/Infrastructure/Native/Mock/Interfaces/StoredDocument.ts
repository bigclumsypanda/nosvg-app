import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface StoredDocument
{
  manifest: NoSvgManifest;
  artwork: string;
  preview: Uint8Array | null;
  references: Record<string, Uint8Array>;
}
