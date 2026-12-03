export class LayerLockedError extends Error
{
  readonly layerId: string;

  constructor(layerId: string)
  {
    super(`layer '${layerId}' is locked`);
    this.name = "LayerLockedError";
    this.layerId = layerId;
  }
}
