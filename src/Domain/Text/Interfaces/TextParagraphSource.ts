import type { TextLineWrapper } from "../Models/TextLineWrapper";
import type { TextBlock } from "./TextBlock";
import type { TextLayoutEdit } from "./TextLayoutEdit";

export interface TextParagraphSource
{
  readonly block: TextBlock;
  readonly edit: TextLayoutEdit;
  readonly width: number | null;
  readonly naturalWidth: number;
  readonly wrapper: TextLineWrapper;
}
