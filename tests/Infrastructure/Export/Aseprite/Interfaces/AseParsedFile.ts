import type { AseParsedCel } from "./AseParsedCel";
import type { AseParsedLayer } from "./AseParsedLayer";

export interface AseParsedFile
{
  readonly fileSize: number;
  readonly frames: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly flags: number;
  readonly frameDuration: number;
  readonly chunkCount: number;
  readonly layers: readonly AseParsedLayer[];
  readonly cels: readonly AseParsedCel[];
  readonly profileType: number;
}
