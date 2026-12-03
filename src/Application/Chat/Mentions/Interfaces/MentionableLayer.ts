export interface MentionableLayer
{
  readonly id: string;
  readonly layerId: string;
  readonly frameId: string;
  readonly packId: string;
  readonly name: string;
  readonly path: readonly string[];
  readonly description?: string;
}
