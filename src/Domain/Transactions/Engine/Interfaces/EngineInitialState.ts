import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface EngineInitialState
{
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
  readonly revision?: number;
}
