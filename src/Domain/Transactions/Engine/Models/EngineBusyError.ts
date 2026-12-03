export class EngineBusyError extends Error
{
  constructor()
  {
    super("a gesture is in progress; end or cancel it before another mutation");
    this.name = "EngineBusyError";
  }
}
