import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";

export type MockManifestOverrides = {
  readonly format?: Partial<NoSvgManifest["format"]>;
  readonly document?: Partial<NoSvgManifest["document"]>;
  readonly canvas?: Partial<NoSvgManifest["canvas"]>;
  readonly layers?: NoSvgManifest["layers"];
  readonly references?: NoSvgManifest["references"];
  readonly aiNotes?: NoSvgManifest["aiNotes"];
  readonly features?: NoSvgManifest["features"];
  readonly export?: NoSvgManifest["export"];
};
