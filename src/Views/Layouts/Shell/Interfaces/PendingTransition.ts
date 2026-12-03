import type { Transition } from "./Transition";

export interface PendingTransition extends Transition
{
  readonly resolve: (accepted: boolean) => void;
}
