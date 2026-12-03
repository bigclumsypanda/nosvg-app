import type { ViewBox } from "@/Domain/Document/Interfaces/ViewBox";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import type { Rect } from "@/Domain/Geometry/Interfaces/Rect";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import { BoundsMeasure } from "@/Domain/Geometry/Models/BoundsMeasure";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { ChatAttachmentPlacement } from "../../Models/ChatAttachmentPlacement";
import type { ChatAttachmentFit } from "../../Types/ChatAttachmentFit";
import type { TraceOrigin } from "../Interfaces/TraceOrigin";
import { TraceSourcePlacement } from "./TraceSourcePlacement";

export class TraceImportPlacement
{
  static resolve(input: {
    readonly artwork: SvgTree;
    readonly frame: ViewBox;
    readonly parentId: string;
    readonly size: { readonly width: number; readonly height: number };
    readonly origin: TraceOrigin | undefined;
    readonly target: Rect | null;
    readonly fit: ChatAttachmentFit | null;
  }): { readonly sourceToFrame: Matrix2D; readonly transform: string }
  {
    const { artwork, parentId, size } = input;

    const source = { minX: 0, minY: 0, width: size.width, height: size.height };
    const fitted = (): Matrix2D => ChatAttachmentPlacement.resolve({ artwork, frame: input.frame, parentId, source, target: input.target, fit: input.fit }).sourceToFrame;
    const sourceToFrame = input.origin === undefined ? fitted() : TraceSourcePlacement.sourceToFrame(input.origin, size.width, size.height);

    const parent = SvgNavigation.resolveTarget(artwork, parentId);
    const parentSpace = parent === undefined ? AffineMatrix.IDENTITY : AffineMatrix.invert(BoundsMeasure.localToRootMatrix(artwork, parent.path));

    return { sourceToFrame, transform: TraceImportPlacement.isIdentity(parentSpace) ? "" : AffineMatrix.serialize(parentSpace) };
  }

  static same(left: Matrix2D, right: Matrix2D): boolean
  {
    return (["a", "b", "c", "d", "e", "f"] as const).every((key) => Math.abs(left[key] - right[key]) < 1e-6);
  }

  private static isIdentity(matrix: Matrix2D): boolean
  {
    return TraceImportPlacement.same(matrix, AffineMatrix.IDENTITY);
  }
}
