export interface TraceLayerScore
{
  readonly layer: string;
  readonly name: string;
  readonly iou: number;
  readonly deltaE: number;
}
