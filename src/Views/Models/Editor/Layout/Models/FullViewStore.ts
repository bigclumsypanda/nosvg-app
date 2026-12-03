export class FullViewStore
{
  private active = false;
  private readonly listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void): () => void => {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  };

  readonly isActive = (): boolean => this.active;

  set(active: boolean): void
  {
    if (active === this.active) {
      return;
    }

    this.active = active;

    for (const listener of this.listeners) {
      listener();
    }
  }
}
