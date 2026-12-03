import type { FrameManifest } from "./FrameManifest";

export interface FrameContent
{
  readonly manifest: FrameManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
}
