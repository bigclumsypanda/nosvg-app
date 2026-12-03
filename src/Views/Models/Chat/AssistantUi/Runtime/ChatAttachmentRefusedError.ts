export class ChatAttachmentRefusedError extends Error
{
  constructor(name: string)
  {
    super(`${name} was not added to the project's files`);
    this.name = "ChatAttachmentRefusedError";
  }
}
