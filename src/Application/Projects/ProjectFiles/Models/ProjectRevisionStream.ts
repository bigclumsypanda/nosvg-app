import type { ProjectRevisionEvent } from "../Interfaces/ProjectRevisionEvent";
import type { ProjectRevisionListener } from "../Interfaces/ProjectRevisionListener";

export class ProjectRevisionStream
{
  private readonly listeners = new Set<ProjectRevisionListener>();

  subscribe(listener: ProjectRevisionListener): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(event: ProjectRevisionEvent): void
  {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (error) {
        console.error("[nosvg] project revision listener failed:", error);
      }
    }
  }
}
