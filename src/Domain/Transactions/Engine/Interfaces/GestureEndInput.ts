import type { SubmitInput } from "./SubmitInput";

export interface GestureEndInput
{
  readonly gestureId: string;
  readonly commit: Omit<SubmitInput, "operations" | "baseRevision">;
}
