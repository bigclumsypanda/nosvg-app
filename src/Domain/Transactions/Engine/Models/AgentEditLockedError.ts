export class AgentEditLockedError extends Error
{
  constructor(reason: string)
  {
    super(reason);
    this.name = "AgentEditLockedError";
  }
}
