import type { PiAuthEvent } from "./PiAuthEvent";
import type { PiAuthPrompt } from "./PiAuthPrompt";

export interface PiAuthInteraction
{
  notify(event: PiAuthEvent): void;
  prompt(prompt: PiAuthPrompt): Promise<string>;
}
