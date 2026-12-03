import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { TextLayoutEdit } from "./TextLayoutEdit";
import type { TextMeasureFont } from "./TextMeasureFont";
import type { TextMeasurer } from "./TextMeasurer";

export interface TextLayoutRequest
{
  readonly chain: readonly SvgElement[];
  readonly previousFont?: TextMeasureFont;
  readonly edit: TextLayoutEdit;
  readonly measurer: TextMeasurer;
}
