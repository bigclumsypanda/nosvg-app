import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import type { TextMeasurer } from "./TextMeasurer";
import type { TextRun } from "./TextRun";
import type { TextRunEdit } from "./TextRunEdit";

export interface TextRunEditRequest
{
  readonly artwork: SvgTree;
  readonly layerId: string;
  readonly run: TextRun;
  readonly edit: TextRunEdit;
  readonly measurer: TextMeasurer;
}
