import type { DocumentId } from "../Types/DocumentId";

export class DocumentIdFactory
{
  static create(): DocumentId
  {
    return crypto.randomUUID() as DocumentId;
  }
}
