export interface LayerBinding
{
  kind: "attribute" | "style" | "transform" | "text";
  element: string;
  attribute?: string;
  property?: string;
  rule?: string;
}
