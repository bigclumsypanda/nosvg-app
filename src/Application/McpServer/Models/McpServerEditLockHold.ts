import type { ProjectEditLock } from "@/Application/Projects/ProjectFiles/Models/ProjectEditLock";

export class McpServerEditLockHold
{
  private readonly lock: Pick<ProjectEditLock, "acquire">;
  private readonly idleMs: number;
  private release: (() => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = 0;

  constructor(lock: Pick<ProjectEditLock, "acquire">, idleMs: number)
  {
    this.lock = lock;
    this.idleMs = idleMs;
  }

  enter(): void
  {
    this.running += 1;
    this.cancelRelease();
    this.release ??= this.lock.acquire("agent");
  }

  leave(): void
  {
    this.running = Math.max(0, this.running - 1);

    if (this.running > 0) {
      return;
    }

    this.cancelRelease();

    this.timer = setTimeout(() => {
      this.timer = null;
      this.release?.();
      this.release = null;
    }, this.idleMs);
  }

  private cancelRelease(): void
  {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
