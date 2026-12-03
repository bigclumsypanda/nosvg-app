import type { PiProviderChangeListener } from "@/Application/Providers/Pi/Types/PiProviderChangeListener";

export class PiProviderChangeNotifier
{
  private readonly listeners = new Set<PiProviderChangeListener>();

  subscribe(listener: PiProviderChangeListener): () => void
  {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(): void
  {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
