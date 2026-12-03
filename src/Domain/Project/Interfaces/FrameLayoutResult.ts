import type { FrameId } from "../Types/FrameId";
import type { FrameLayoutProposal } from "./FrameLayoutProposal";

export type FrameLayoutResult = {
  readonly ok: true;
  readonly proposal: FrameLayoutProposal;
  readonly pushedCount: number;
} | {
  readonly ok: false;
  readonly reason: string;
  readonly movedIds?: readonly FrameId[];
};
