import type { AgentEntries } from "./AgentEntries";

export type ProjectFileEntries = {
  readonly manifestJson: string;
  readonly frameManifestJson: Readonly<Record<string, string>>;
  readonly frameArtwork: Readonly<Record<string, string>>;
  readonly framePreview: Readonly<Record<string, Uint8Array>>;
  readonly frameReferences: Readonly<Record<string, Readonly<Record<string, Uint8Array>>>>;
  readonly agent: AgentEntries;
  readonly filesIndex: string | null;
};
