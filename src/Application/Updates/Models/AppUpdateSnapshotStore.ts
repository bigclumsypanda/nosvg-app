import { DEFAULT_APP_UPDATES_PREFERENCE } from "@/Application/Preferences/Config/AppUpdatesPreferenceConfig";

import type { AppUpdateSnapshot } from "../Interfaces/AppUpdateSnapshot";

export class AppUpdateSnapshotStore
{
  private readonly listeners = new Set<() => void>();
  private snapshot: AppUpdateSnapshot = { state: { phase: "idle" }, automatic: DEFAULT_APP_UPDATES_PREFERENCE.automatic, lastCheckedAt: null };

  get(): AppUpdateSnapshot
  {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  update(change: Partial<AppUpdateSnapshot>): void
  {
    this.snapshot = { ...this.snapshot, ...change };

    for (const listener of this.listeners) {
      listener();
    }
  }
}
