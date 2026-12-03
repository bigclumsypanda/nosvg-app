export class ReferenceImageDecodeError extends Error
{
  constructor(message = "the file could not be decoded as an image")
  {
    super(message);
    this.name = "ReferenceImageDecodeError";
  }
}
