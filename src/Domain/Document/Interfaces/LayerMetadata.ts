import type { ParameterDef } from "./ParameterDef";

export interface LayerMetadata
{
  name: string;
  description?: string;
  tags?: readonly string[];
  locked?: boolean;
  params?: readonly ParameterDef[];
  sortingLayer?: string;
  sortingOrder?: number;
  flags?: Readonly<Record<string, string>>;
}
