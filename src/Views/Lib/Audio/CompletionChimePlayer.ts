import type { CompletionChimeKind, CompletionChimeTone } from "./CompletionChimeTone";
import { COMPLETION_CHIME_PEAK_GAIN, COMPLETION_CHIME_TONES } from "./Config/CompletionChimeConfig";

export class CompletionChimePlayer
{
  static create(): CompletionChimePlayer
  {
    return new CompletionChimePlayer();
  }

  private context: AudioContext | null = null;

  play(kind: CompletionChimeKind): void
  {
    try {
      const context = this.ensureContext();

      if (context === null) {
        return;
      }

      void context.resume().catch(() => undefined);

      for (const tone of COMPLETION_CHIME_TONES[kind]) {
        CompletionChimePlayer.scheduleTone(context, tone);
      }
    } catch {
    }
  }

  // Browsers start an AudioContext suspended outside a user gesture, and resume() without one stays suspended.
  unlockOnGesture(): () => void
  {
    if (typeof window === "undefined") {
      return () => undefined;
    }

    const unlock = (): void => {
      try {
        const context = this.ensureContext();

        if (context !== null) {
          void context.resume().catch(() => undefined);
        }
      } catch {
      }
    };

    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }

  private ensureContext(): AudioContext | null
  {
    if (this.context !== null) {
      return this.context;
    }

    if (typeof AudioContext !== "function") {
      return null;
    }

    this.context = new AudioContext();

    return this.context;
  }

  private static scheduleTone(context: AudioContext, tone: CompletionChimeTone): void
  {
    const startAt = context.currentTime + tone.startAtSec;
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = tone.frequencyHz;
    gain.gain.setValueAtTime(COMPLETION_CHIME_PEAK_GAIN, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + tone.durationSec);

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + tone.durationSec);
  }
}
