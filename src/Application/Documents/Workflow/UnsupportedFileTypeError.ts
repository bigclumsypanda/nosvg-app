export class UnsupportedFileTypeError extends Error
{
  constructor()
  {
    super("unsupported file type");
    this.name = "UnsupportedFileTypeError";
  }
}
