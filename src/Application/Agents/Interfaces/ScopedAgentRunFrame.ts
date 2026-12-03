export interface ScopedAgentRunFrame
{
  readonly id: string;
  readonly packId: string;
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly layerCount: number;
  readonly topLayerNames: readonly string[];
}
