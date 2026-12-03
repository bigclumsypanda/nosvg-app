import type { ParameterModel } from "../Types/ParameterModel";

export interface ParameterEditorProps
{
  readonly model: ParameterModel;
  readonly draft: string;
  readonly disabled: boolean;
  readonly describedBy?: string;
  readonly onDraftChange: (text: string) => void;
  readonly onDraftCommit: () => void;
  readonly onDraftCancel: () => void;
  readonly onScrub: (value: unknown) => void;
  // Radix reports a keyboard step's commit before its change, so the end event carries `finalValue`, applied first.
  readonly onScrubEnd: (finalValue?: unknown) => void;
  readonly onSubmit: (value: unknown) => void;
}
