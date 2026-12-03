export class TraceCutLedger
{
  private readonly cutters = new Map<string, Set<string>>();

  sever(upper: string, lower: string): void
  {
    const set = this.cutters.get(lower) ?? new Set<string>();

    set.add(upper);
    this.cutters.set(lower, set);
  }

  isSevered(upper: string, lower: string): boolean
  {
    return this.cutters.get(lower)?.has(upper) === true;
  }

  cutsOf(region: string): readonly string[]
  {
    return [...(this.cutters.get(region) ?? [])];
  }

  get size(): number
  {
    return this.cutters.size;
  }
}
