import type { TextAlign } from "../Types/TextAlign";

export interface TextRunEdit
{
  readonly content?: string;
  readonly fontFamily?: string | null;
  readonly fontSize?: string | null;
  readonly fontWeight?: string | null;
  readonly fill?: string | null;
  readonly align?: TextAlign;
  readonly width?: number | null;
}
