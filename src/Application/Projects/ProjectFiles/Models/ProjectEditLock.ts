import { PROJECT_EDIT_UNLOCKED } from "../Config/ProjectEditLockConfig";
import type { ProjectEditLockState } from "../Interfaces/ProjectEditLockState";
import type { ProjectEditLockReason } from "../Types/ProjectEditLockReason";

export class ProjectEditLock
{
  private readonly holds = new Map<ProjectEditLockReason, number>();
  private readonly listeners = new Set<() => void>();
  private current: ProjectEditLockState = PROJECT_EDIT_UNLOCKED;

  acquire(reason: ProjectEditLockReason): () => void
  {
    let held = true;

    this.holds.set(reason, (this.holds.get(reason) ?? 0) + 1);
    this.refresh();

    return () => {
      if (!held) {
        return;
      }

      held = false;
      this.release(reason);
    };
  }

  state(): ProjectEditLockState
  {
    return this.current;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  private release(reason: ProjectEditLockReason): void
  {
    const count = (this.holds.get(reason) ?? 0) - 1;

    if (count > 0) {
      this.holds.set(reason, count);
    } else {
      this.holds.delete(reason);
    }

    this.refresh();
  }

  private refresh(): void
  {
    const agent = this.holds.has("agent");

    if (agent === this.current.agent) {
      return;
    }

    this.current = { locked: agent, agent };

    for (const listener of this.listeners) {
      listener();
    }
  }
}
