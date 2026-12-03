import type { TextSpan } from "./TextSpan";

export interface TextLine
{
  readonly text: string;
  readonly baseline: number;
  readonly wrapped: boolean;
  readonly hyphenated: boolean;
  readonly spans?: readonly TextSpan[];
}
