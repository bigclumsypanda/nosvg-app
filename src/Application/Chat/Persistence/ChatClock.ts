export class ChatClock
{
  static nowIso(): string
  {
    return new Date().toISOString();
  }
}
