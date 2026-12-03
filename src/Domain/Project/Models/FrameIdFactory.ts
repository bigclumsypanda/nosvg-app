import type { FrameId } from "../Types/FrameId";

export class FrameIdFactory
{
  static create(): FrameId
  {
    return crypto.randomUUID() as FrameId;
  }
}
