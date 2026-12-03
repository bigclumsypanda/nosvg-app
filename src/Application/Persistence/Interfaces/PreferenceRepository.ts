import type { PreferenceRecord } from "./PreferenceRecord";

export interface PreferenceRepository
{
  get(key: string): Promise<string | null>;
  set(key: string, value: string, at: string): Promise<void>;
  remove(key: string): Promise<void>;
  list(): Promise<readonly PreferenceRecord[]>;
}
