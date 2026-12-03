import type { FrameContent } from "@/Domain/Project/Interfaces/FrameContent";

export interface LiveFramePreview
{
  readonly frameId: string;
  readonly content: FrameContent;
  readonly markup: string;
}
