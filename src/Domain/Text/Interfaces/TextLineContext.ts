import type { TextLineWrapper } from "../Models/TextLineWrapper";
import type { TextBlock } from "./TextBlock";
import type { TextLine } from "./TextLine";

export interface TextLineContext
{
  readonly block: TextBlock;
  readonly line: TextLine;
  readonly next: TextLine | undefined;
  readonly wrapper: TextLineWrapper;
}
