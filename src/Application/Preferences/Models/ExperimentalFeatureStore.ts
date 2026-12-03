import { DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE } from "../Config/ExperimentalFeatures";
import type { ExperimentalFeaturesPreference } from "../Interfaces/ExperimentalFeaturesPreference";
import type { PreferencesService } from "../Interfaces/PreferencesService";
import type { ExperimentalFeatureId } from "../Types/ExperimentalFeatureId";
import { ExperimentalFeatureGate } from "./ExperimentalFeatureGate";

export class ExperimentalFeatureStore
{
  readonly gate: ExperimentalFeatureGate;
  private readonly preferences: PreferencesService;
  private readonly listeners = new Set<() => void>();
  private snapshot: ExperimentalFeaturesPreference = DEFAULT_EXPERIMENTAL_FEATURES_PREFERENCE;
  private changedBeforeLoad = false;

  constructor(preferences: PreferencesService)
  {
    this.preferences = preferences;
    this.gate = new ExperimentalFeatureGate(() => this.snapshot);
  }

  async load(): Promise<void>
  {
    const stored = await this.preferences.getExperimentalFeatures();

    if (this.changedBeforeLoad) {
      return;
    }

    this.publish(stored);
  }

  get(): ExperimentalFeaturesPreference
  {
    return this.snapshot;
  }

  subscribe(listener: () => void): () => void
  {
    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  async setEnabled(id: ExperimentalFeatureId, enabled: boolean): Promise<void>
  {
    this.changedBeforeLoad = true;

    const next = { ...this.snapshot, [id]: enabled };

    this.publish(next);
    await this.preferences.setExperimentalFeatures(next);
  }

  private publish(next: ExperimentalFeaturesPreference): void
  {
    this.snapshot = next;

    for (const listener of this.listeners) {
      listener();
    }
  }
}
