import { PI_ENABLED_MODELS_PREFERENCE_KEY } from "../Config/PiModelVisibilityConfig";
import type { PiModelVisibilityStorage } from "../Interfaces/PiModelVisibilityStorage";
import type { PiEnabledModels } from "../Types/PiEnabledModels";

export class PiModelVisibilityStore
{
  private readonly storage: PiModelVisibilityStorage | undefined;
  private readonly now: () => string;
  private cache: PiEnabledModels | null = null;

  constructor(storage: PiModelVisibilityStorage | undefined, now: () => string)
  {
    this.storage = storage;
    this.now = now;
  }

  async enabledModelIds(providerId: string): Promise<ReadonlySet<string>>
  {
    const enabled = await this.read();

    return new Set(enabled[providerId] ?? []);
  }

  async setEnabled(providerId: string, modelIds: readonly string[], enabled: boolean): Promise<void>
  {
    const stored = await this.read();
    const changed = new Set(modelIds);
    const current = (stored[providerId] ?? []).filter((candidate) => !changed.has(candidate));
    const next = enabled ? [...current, ...changed] : current;

    await this.write({ ...stored, [providerId]: next });
  }

  async forgetProvider(providerId: string): Promise<void>
  {
    const stored = await this.read();

    if (stored[providerId] === undefined) {
      return;
    }

    const next = Object.fromEntries(Object.entries(stored).filter(([candidate]) => candidate !== providerId));

    await this.write(next);
  }

  private async read(): Promise<PiEnabledModels>
  {
    if (this.cache !== null) {
      return this.cache;
    }

    this.cache = await this.load();

    return this.cache;
  }

  private async load(): Promise<PiEnabledModels>
  {
    if (this.storage === undefined) {
      return {};
    }

    try {
      const raw = await this.storage.get(PI_ENABLED_MODELS_PREFERENCE_KEY);

      return raw === null ? {} : PiModelVisibilityStore.parse(raw);
    } catch (error) {
      console.warn("[nosvg] failed to read enabled models", error);

      return {};
    }
  }

  private async write(next: PiEnabledModels): Promise<void>
  {
    this.cache = next;

    if (this.storage === undefined) {
      return;
    }

    await this.storage.set(PI_ENABLED_MODELS_PREFERENCE_KEY, JSON.stringify(next), this.now());
  }

  private static parse(raw: string): PiEnabledModels
  {
    const value: unknown = JSON.parse(raw);

    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return {};
    }

    const entries = Object.entries(value).map(([providerId, ids]): [string, readonly string[]] => [providerId, PiModelVisibilityStore.stringList(ids)]);

    return Object.fromEntries(entries);
  }

  private static stringList(value: unknown): readonly string[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((item): item is string => typeof item === "string");
  }
}
