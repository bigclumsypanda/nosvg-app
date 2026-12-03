export class SvgSubtreeRejectedError extends Error
{
  constructor(message: string)
  {
    super(message);
    this.name = "SvgSubtreeRejectedError";
  }
}
