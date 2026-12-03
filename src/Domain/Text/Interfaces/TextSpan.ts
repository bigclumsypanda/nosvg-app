import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";

export interface TextSpan
{
  readonly text: string;
  readonly attrs: SvgElement["attrs"];
}
