import type { FrameId } from "../Types/FrameId";
import type { PackId } from "../Types/PackId";
import type { FrameBackground } from "./FrameBackground";
import type { FrameContent } from "./FrameContent";
import type { FrameRect } from "./FrameRect";
import type { FrameSettings } from "./FrameSettings";

export interface Frame
{
  readonly id: FrameId;
  readonly packId: PackId;
  readonly name: string;
  readonly rect: FrameRect;
  readonly background: FrameBackground;
  readonly settings: FrameSettings;
  readonly content: FrameContent;
}
