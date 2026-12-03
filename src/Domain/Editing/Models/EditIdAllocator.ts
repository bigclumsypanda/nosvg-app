export class EditIdAllocator
{
  private readonly taken: Set<string>;

  constructor(taken: Iterable<string>)
  {
    this.taken = new Set(taken);
  }

  allocate(base: string): string
  {
    const stem = EditIdAllocator.stem(base);
    let candidate = stem;
    let counter = 2;

    while (this.taken.has(candidate)) {
      candidate = `${stem}-${counter}`;
      counter += 1;
    }

    this.taken.add(candidate);

    return candidate;
  }

  reserve(ids: Iterable<string>): void
  {
    for (const id of ids) {
      this.taken.add(id);
    }
  }

  private static stem(base: string): string
  {
    const cleaned = base.replace(/-\d+$/, "").replace(/[^A-Za-z0-9_-]/g, "-").replace(/^[^A-Za-z]+/, "");

    return cleaned.length === 0 ? "shape" : cleaned.slice(0, 48);
  }
}
