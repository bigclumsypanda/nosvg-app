import type { KeyboardEvent } from "react";

export interface NumericFieldProps
{
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onBlur: (value: string) => void;
  readonly onFocus?: () => void;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  readonly disabled?: boolean;
  readonly readOnly?: boolean;
  readonly placeholder?: string;
  readonly title?: string;
  readonly ariaLabel?: string;
  readonly invalid?: boolean;
  readonly describedBy?: string;
  readonly inputMode?: "decimal" | "numeric";
  readonly min?: number;
  readonly max?: number;
  readonly step?: number | "any";
  readonly type?: "number" | "text";
}
