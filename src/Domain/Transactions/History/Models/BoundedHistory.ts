import type { BoundedHistoryOptions } from "../Interfaces/BoundedHistoryOptions";

export class BoundedHistory<T>
{
  private readonly entries: Array<{ value: T; bytes: number }> = [];
  private readonly maxEntries: number;
  private readonly maxBytes: number;
  private totalBytes = 0;

  constructor(options: BoundedHistoryOptions)
  {
    this.maxEntries = options.maxEntries;
    this.maxBytes = options.maxBytes;
  }

  get size(): number
  {
    return this.entries.length;
  }

  get bytes(): number
  {
    return this.totalBytes;
  }

  get isFull(): boolean
  {
    return this.size >= this.maxEntries || this.totalBytes >= this.maxBytes;
  }

  push(value: T, estimatedBytes: number): void
  {
    this.entries.push({ value, bytes: estimatedBytes });
    this.totalBytes += estimatedBytes;
  }

  pop(): T | undefined
  {
    const entry = this.entries.pop();

    if (entry === undefined) {
      return undefined;
    }

    this.totalBytes -= entry.bytes;

    return entry.value;
  }

  peek(): T | undefined
  {
    const entry = this.entries[this.entries.length - 1];

    return entry?.value;
  }

  clear(): void
  {
    this.entries.length = 0;
    this.totalBytes = 0;
  }

  snapshot(): readonly T[]
  {
    return this.entries.map((entry) => entry.value).reverse();
  }

  prune(): number
  {
    let removed = 0;

    while (
      this.entries.length > 0
      && (this.size > this.maxEntries || this.totalBytes > this.maxBytes)
    ) {
      const oldest = this.entries.shift();

      if (oldest === undefined) {
        break;
      }

      this.totalBytes -= oldest.bytes;
      removed += 1;
    }

    return removed;
  }
}
