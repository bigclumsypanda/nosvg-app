export interface PiModelVisibilityStorage
{
  get(key: string): Promise<string | null>;
  set(key: string, value: string, at: string): Promise<void>;
}
