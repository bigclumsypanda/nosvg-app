export class EmptyProjectError extends Error
{
  constructor(message = "the project file contains no frames")
  {
    super(message);
    this.name = "EmptyProjectError";
  }
}
