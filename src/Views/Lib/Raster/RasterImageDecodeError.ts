export class RasterImageDecodeError extends Error
{
  constructor(message: string)
  {
    super(message);
    this.name = "RasterImageDecodeError";
  }
}
