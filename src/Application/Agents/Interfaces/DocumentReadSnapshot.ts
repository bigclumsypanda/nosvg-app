import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface DocumentReadSnapshot
{
  readonly revision: number;
  readonly manifest: NoSvgManifest;
  readonly artwork: string;
}
