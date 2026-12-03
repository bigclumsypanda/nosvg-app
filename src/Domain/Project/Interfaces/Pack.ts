import type { FrameId } from "../Types/FrameId";
import type { PackId } from "../Types/PackId";
import type { PackSettings } from "./PackSettings";

export interface Pack
{
  readonly id: PackId;
  readonly name: string;
  readonly frameOrder: readonly FrameId[];
  readonly settings: PackSettings;
}
