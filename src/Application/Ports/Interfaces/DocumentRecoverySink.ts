import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export interface DocumentRecoverySink
{
  onPersisted(id: string, outcome: { path: string; revision: number }, manifest: NoSvgManifest): Promise<void>;
}
