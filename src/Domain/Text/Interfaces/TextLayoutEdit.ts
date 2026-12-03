import type { TextAlign } from "../Types/TextAlign";

export interface TextLayoutEdit
{
  readonly content?: string;
  readonly align?: TextAlign;
  readonly width?: number | null;
}
