import type { FrameId } from "@/Domain/Project/Types/FrameId";
import type { PackId } from "@/Domain/Project/Types/PackId";

export type CreateFrameInput = {
  readonly packId: PackId;
  readonly name?: string;
  readonly width?: number;
  readonly height?: number;
  readonly desiredPoint?: { readonly x: number; readonly y: number };
  readonly activeFrameId?: FrameId;
};
