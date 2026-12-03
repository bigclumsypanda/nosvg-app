import type { CompletionChimeKind, CompletionChimeTone } from "../CompletionChimeTone";

export const COMPLETION_CHIME_TONES: Readonly<Record<CompletionChimeKind, readonly CompletionChimeTone[]>> = {
  finished: [
    { frequencyHz: 659.25, startAtSec: 0, durationSec: 0.14 },
    { frequencyHz: 880, startAtSec: 0.12, durationSec: 0.2 },
  ],
  error: [
    { frequencyHz: 392, startAtSec: 0, durationSec: 0.16 },
    { frequencyHz: 261.63, startAtSec: 0.14, durationSec: 0.24 },
  ],
};

export const COMPLETION_CHIME_PEAK_GAIN = 0.18;
