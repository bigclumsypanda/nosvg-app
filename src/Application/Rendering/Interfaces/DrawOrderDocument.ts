import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface DrawOrderDocument
{
  readonly artwork: string;
  readonly manifest: NoSvgManifest;
}
