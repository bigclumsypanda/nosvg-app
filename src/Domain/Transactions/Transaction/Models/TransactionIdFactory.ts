import type { TransactionId } from "../Types/TransactionId";

export class TransactionIdFactory
{
  static create(): TransactionId
  {
    return crypto.randomUUID() as TransactionId;
  }
}
