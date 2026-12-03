import type { AgentCanvasCue } from "../Types/AgentCanvasCue";

export class AgentCanvasCueBus
{
  private readonly listeners = new Set<(cue: AgentCanvasCue) => void>();

  subscribe(listener: (cue: AgentCanvasCue) => void): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  publish(cue: AgentCanvasCue): void
  {
    for (const listener of this.listeners) {
      listener(cue);
    }
  }
}
