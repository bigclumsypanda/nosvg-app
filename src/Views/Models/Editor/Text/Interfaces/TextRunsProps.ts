import type { EditorSession } from "@/Application/Editor/Interfaces/EditorSession";
import type { TextRun } from "@/Domain/Text/Interfaces/TextRun";

export interface TextRunsProps
{
  readonly session: EditorSession;
  readonly layerId: string;
  readonly runs: readonly TextRun[];
}
