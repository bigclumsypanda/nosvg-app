import type { FullViewStore } from "../Models/FullViewStore";

export interface FullViewController
{
  readonly store: FullViewStore;
  readonly available: boolean;
  readonly toggle: () => void;
}
