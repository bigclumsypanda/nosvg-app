import type { LucideIcon } from "lucide-react";

import type { MixedValue } from "../Types/MixedValue";

export interface BooleanControlProps
{
  readonly label: string;
  readonly value: MixedValue<boolean>;
  readonly onChange: (value: boolean) => void;
  readonly disabled?: boolean;
  readonly icons?: { readonly on: LucideIcon; readonly off: LucideIcon };
}
