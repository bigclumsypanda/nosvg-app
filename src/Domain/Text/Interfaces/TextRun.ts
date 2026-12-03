import type { TextAlign } from "../Types/TextAlign";

export interface TextRun
{
  readonly id: string | undefined;
  readonly index: number;
  readonly content: string;
  readonly fontFamily: string | undefined;
  readonly fontSize: string | undefined;
  readonly fontWeight: string | undefined;
  readonly fill: string | undefined;
  readonly align: TextAlign;
  readonly width: number | undefined;
}
