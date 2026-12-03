import type { TextRun } from "@/Domain/Text/Interfaces/TextRun";
import type { TextRunEdit } from "@/Domain/Text/Interfaces/TextRunEdit";

export interface TextRunRowProps
{
  readonly run: TextRun;
  readonly ordinal: number | null;
  readonly onEdit: (run: TextRun, edit: TextRunEdit) => void;
}
