export class LayerNameValidationError extends Error
{
  constructor()
  {
    super("layer name validation failed");
    this.name = "LayerNameValidationError";
  }
}
