import type { TextAlign } from "../Types/TextAlign";
import type { TextLine } from "./TextLine";

export interface TextBlock
{
  readonly anchorX: number;
  readonly firstBaseline: number;
  readonly lineHeight: number;
  readonly width: number | null;
  readonly align: TextAlign;
  readonly lines: readonly TextLine[];
}
