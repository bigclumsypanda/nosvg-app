import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface RecoverySnapshotInput
{
  readonly documentId: string;
  readonly canonicalPath: string | null;
  readonly revision: number;
  readonly persistedRevision: number;
  readonly savedAt: string;
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
}
