export class EmbeddedRasterMissingError extends Error
{
  constructor(token: string)
  {
    super(`unknown embedded image '${token}'; copy the href of an existing <image> exactly as a read tool returned it — new bitmaps cannot be created from text`);
    this.name = "EmbeddedRasterMissingError";
  }
}
