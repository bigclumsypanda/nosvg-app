import { afterEach, describe, expect, it, vi } from "vitest";

import { CompletionChimePlayer } from "@/Views/Lib/Audio/CompletionChimePlayer";

interface ScheduledTone
{
  frequencyHz: number;
  started: boolean;
}

class FakeOscillator
{
  frequency = { value: 0 };
  started = false;
  private readonly onStart: (tone: ScheduledTone) => void;

  constructor(onStart: (tone: ScheduledTone) => void)
  {
    this.onStart = onStart;
  }

  connect(): void
  {
  }

  start(): void
  {
    this.started = true;
    this.onStart({ frequencyHz: this.frequency.value, started: true });
  }

  stop(): void
  {
  }
}

class FakeAudioContext
{
  static resumed = 0;
  static tones: ScheduledTone[] = [];

  readonly currentTime = 10;
  readonly destination = {};

  resume(): Promise<void>
  {
    FakeAudioContext.resumed += 1;

    return Promise.resolve();
  }

  createOscillator(): FakeOscillator
  {
    return new FakeOscillator((tone) => {
      FakeAudioContext.tones.push(tone);
    });
  }

  createGain(): { gain: { setValueAtTime(): void; exponentialRampToValueAtTime(): void }; connect(): void }
  {
    return {
      gain: {
        setValueAtTime: () => undefined,
        exponentialRampToValueAtTime: () => undefined,
      },
      connect: () => undefined,
    };
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeAudioContext.resumed = 0;
  FakeAudioContext.tones = [];
});

describe("CompletionChimePlayer", () => {
  it("plays an ascending two-tone chime for finished runs", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);

    CompletionChimePlayer.create().play("finished");

    expect(FakeAudioContext.resumed).toBe(1);

    expect(FakeAudioContext.tones).toEqual([
      { frequencyHz: 659.25, started: true },
      { frequencyHz: 880, started: true },
    ]);
  });

  it("plays a descending two-tone chime for failed runs", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);

    CompletionChimePlayer.create().play("error");

    expect(FakeAudioContext.tones).toEqual([
      { frequencyHz: 392, started: true },
      { frequencyHz: 261.63, started: true },
    ]);
  });

  it("stays silent without throwing when AudioContext is unavailable", () => {
    expect(() => CompletionChimePlayer.create().play("finished")).not.toThrow();
    expect(() => CompletionChimePlayer.create().play("error")).not.toThrow();
  });

  it("warms the context on the first user gesture and cleans the listeners up", () => {
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const listeners = new Map<string, () => void>();

    vi.stubGlobal("window", {
      addEventListener: (type: string, handler: () => void): void => {
        listeners.set(type, handler);
      },
      removeEventListener: (type: string): void => {
        listeners.delete(type);
      },
    });

    const player = CompletionChimePlayer.create();
    const release = player.unlockOnGesture();

    expect([...listeners.keys()].sort()).toEqual(["keydown", "pointerdown"]);

    listeners.get("pointerdown")?.();

    expect(FakeAudioContext.resumed).toBe(1);

    release();

    expect(listeners.size).toBe(0);
  });

  it("unlock is a no-op without throwing when there is no window", () => {
    expect(() => CompletionChimePlayer.create().unlockOnGesture()()).not.toThrow();
  });
});
