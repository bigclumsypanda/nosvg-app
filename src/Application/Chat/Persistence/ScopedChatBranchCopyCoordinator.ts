import type { CopyProjectChatsInput } from "../Interfaces/CopyProjectChatsInput";

export class ScopedChatBranchCopyCoordinator
{
  private readonly pending = new Map<string, Promise<number>>();

  run(input: CopyProjectChatsInput, copy: () => Promise<number>, onSettled: () => void): Promise<number>
  {
    const run = copy().then((copied) => {
      onSettled();

      return copied;
    });

    this.pending.set(input.toProjectId, run);

    void run.finally(() => {
      if (this.pending.get(input.toProjectId) === run) {
        this.pending.delete(input.toProjectId);
      }
    }).catch(() => undefined);

    return run;
  }

  async settle(projectId: string): Promise<void>
  {
    const pending = this.pending.get(projectId);

    if (pending !== undefined) {
      await pending.catch(() => undefined);
    }
  }
}
