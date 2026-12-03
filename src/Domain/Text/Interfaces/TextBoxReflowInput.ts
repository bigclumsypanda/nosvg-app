import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { TextBoxLocation } from "./TextBoxLocation";
import type { TextMeasurer } from "./TextMeasurer";

export interface TextBoxReflowInput
{
  readonly before: SvgTree;
  readonly after: SvgTree;
  readonly box: TextBoxLocation;
  readonly measurer: TextMeasurer;
}
