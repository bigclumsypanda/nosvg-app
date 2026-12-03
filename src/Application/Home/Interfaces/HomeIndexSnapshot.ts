import type { HomeDocument } from "./HomeDocument";

export interface HomeIndexSnapshot
{
  readonly loading: boolean;
  readonly indexAvailable: boolean;
  readonly detail: string | null;
  readonly recents: readonly HomeDocument[];
  readonly unavailableRecents: readonly HomeDocument[];
}
