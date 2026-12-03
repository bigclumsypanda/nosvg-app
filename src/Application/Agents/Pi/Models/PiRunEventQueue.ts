import type { PiAgentRunEvent } from "../Interfaces/PiAgentRunEvent";

export class PiRunEventQueue implements AsyncIterable<PiAgentRunEvent>
{
  private readonly buffered: PiAgentRunEvent[] = [];
  private readonly waiters: ((result: IteratorResult<PiAgentRunEvent>) => void)[] = [];
  private closed = false;

  push(event: PiAgentRunEvent): void
  {
    if (this.closed) {
      return;
    }

    const waiter = this.waiters.shift();

    if (waiter !== undefined) {
      waiter({ value: event, done: false });

      return;
    }

    this.buffered.push(event);
  }

  close(): void
  {
    if (this.closed) {
      return;
    }

    this.closed = true;

    for (const waiter of this.waiters.splice(0)) {
      waiter({ value: undefined, done: true });
    }
  }

  [Symbol.asyncIterator](): AsyncIterator<PiAgentRunEvent>
  {
    return {
      next: (): Promise<IteratorResult<PiAgentRunEvent>> => {
        const event = this.buffered.shift();

        if (event !== undefined) {
          return Promise.resolve({ value: event, done: false });
        }

        if (this.closed) {
          return Promise.resolve({ value: undefined, done: true });
        }

        return new Promise((resolve) => {
          this.waiters.push(resolve);
        });
      },
      return: (): Promise<IteratorResult<PiAgentRunEvent>> => {
        this.close();

        return Promise.resolve({ value: undefined, done: true });
      },
    };
  }
}
