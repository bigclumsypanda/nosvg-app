export class ReferenceImageDecodeError extends Error
{
  constructor(message: string)
  {
    super(message);
    this.name = "ReferenceImageDecodeError";
  }
}
