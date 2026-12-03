export interface LayerEditCommitResult
{
  readonly layerId: string | null;
  readonly removedParameters: readonly string[];
}
