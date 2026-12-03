import type { OraStackAttributeMap } from "./OraStackAttributeMap";

export interface OraStackNode
{
  readonly kind: string;
  readonly attributes: OraStackAttributeMap;
  readonly children: readonly OraStackNode[];
}
