import type { PackId } from "../Types/PackId";

export class PackIdFactory
{
  static create(): PackId
  {
    return crypto.randomUUID() as PackId;
  }
}
