import type { CompatibilityWarning } from "@/Domain/Document/Interfaces/CompatibilityWarning";
import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface NoSvgOpenDocument
{
  readonly version: number;
  readonly manifest: NoSvgManifest | null;
  readonly artwork: string | null;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
  readonly warnings: readonly CompatibilityWarning[];
}
