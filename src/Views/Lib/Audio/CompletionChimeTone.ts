export interface CompletionChimeTone
{
  readonly frequencyHz: number;
  readonly startAtSec: number;
  readonly durationSec: number;
}

export type CompletionChimeKind = "finished" | "error";
