import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export type ImportedFrameContent = {
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
  readonly preview: Uint8Array | null;
  readonly references: Readonly<Record<string, Uint8Array>>;
};
