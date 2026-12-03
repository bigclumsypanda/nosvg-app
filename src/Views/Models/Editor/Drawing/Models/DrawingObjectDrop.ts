import type { DropPlacement } from "@/Domain/Editing/Types/DropPlacement";

export class DrawingObjectDrop
{
  static placement(rect: { readonly top: number; readonly height: number }, y: number, isGroup: boolean): DropPlacement
  {
    const share = rect.height <= 0 ? 0.5 : (y - rect.top) / rect.height;

    if (isGroup && share > 0.3 && share < 0.7) {
      return "inside";
    }

    return share < 0.5 ? "above" : "below";
  }
}
