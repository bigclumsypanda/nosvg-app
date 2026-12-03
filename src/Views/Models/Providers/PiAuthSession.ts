import type { PiAuthPort } from "@/Application/Providers/Pi/Interfaces/PiAuthPort";
import type { PiAuthInteraction } from "@/Application/Providers/Pi/Types/PiAuthInteraction";
import type { PiAuthMethodId } from "@/Application/Providers/Pi/Types/PiAuthMethodId";
import type { PiAuthOutcome } from "@/Application/Providers/Pi/Types/PiAuthOutcome";

import { IDLE } from "./Config/PiAuthSessionConfig";
import type { PiAuthSessionSnapshot } from "./Interfaces/PiAuthSessionSnapshot";

export class PiAuthSession
{
  private readonly authPort: PiAuthPort;
  private readonly listeners = new Set<() => void>();
  private snapshot: PiAuthSessionSnapshot = IDLE;
  private resolvePrompt: ((value: string) => void) | null = null;
  private rejectPrompt: ((error: unknown) => void) | null = null;
  private controller = new AbortController();
  private answer: string | null = null;

  constructor(authPort: PiAuthPort)
  {
    this.authPort = authPort;
  }

  getSnapshot = (): PiAuthSessionSnapshot => this.snapshot;

  subscribe = (listener: () => void): () => void => {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  };

  async start(providerId: string, method: PiAuthMethodId, answer?: string): Promise<PiAuthOutcome>
  {
    this.controller = new AbortController();
    this.answer = answer ?? null;
    this.update({ status: "running", events: [], prompt: null, outcome: null });

    const outcome = await this.authPort.login({
      providerId,
      method,
      interaction: this.interaction(),
      signal: this.controller.signal,
    });

    this.resolvePrompt = null;
    this.rejectPrompt = null;
    this.answer = null;
    this.update({ status: outcome.status, prompt: null, outcome });

    return outcome;
  }

  submit(value: string): void
  {
    const resolve = this.resolvePrompt;

    this.resolvePrompt = null;
    this.rejectPrompt = null;
    this.update({ prompt: null });
    resolve?.(value);
  }

  cancel(): void
  {
    const reject = this.rejectPrompt;

    this.resolvePrompt = null;
    this.rejectPrompt = null;
    this.update({ prompt: null });
    this.controller.abort();
    reject?.(PiAuthSession.abortError());
  }

  reset(): void
  {
    this.update(IDLE);
  }

  private interaction(): PiAuthInteraction
  {
    return {
      notify: (event) => {
        this.update({ events: [...this.snapshot.events, event] });
      },
      prompt: (prompt) => {
        const answer = this.answer;

        if (answer !== null && prompt.type === "secret") {
          this.answer = null;

          return Promise.resolve(answer);
        }

        return new Promise<string>((resolve, reject) => {
          this.resolvePrompt = resolve;
          this.rejectPrompt = reject;
          this.update({ prompt });
        });
      },
    };
  }

  private update(patch: Partial<PiAuthSessionSnapshot>): void
  {
    this.snapshot = { ...this.snapshot, ...patch };

    for (const listener of this.listeners) {
      listener();
    }
  }

  private static abortError(): Error
  {
    const error = new Error("login cancelled");
    error.name = "AbortError";

    return error;
  }
}
