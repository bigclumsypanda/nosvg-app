import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import { MAX_RENDER_REQUEST_DIMENSION } from "../Config/DocumentReadBudgets";
import type { RenderViewBox } from "../Interfaces/RenderViewBox";

export class DocumentReadRenderRegion
{
  static validate(value: unknown): string | null
  {
    if (value === undefined) {
      return null;
    }

    if (DocumentReadRenderRegion.of(value) === null) {
      return "region must be {x, y, width, height} in frame coordinates with a positive width and height";
    }

    return null;
  }

  static of(value: unknown): RenderViewBox | null
  {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return null;
    }

    const { x, y, width, height } = value as Record<string, unknown>;
    const numbers = [x, y, width, height].every((part) => typeof part === "number" && Number.isFinite(part));

    if (!numbers || typeof x !== "number" || typeof y !== "number" || typeof width !== "number" || typeof height !== "number") {
      return null;
    }

    if (width <= 0 || height <= 0 || width > MAX_RENDER_REQUEST_DIMENSION * 100 || height > MAX_RENDER_REQUEST_DIMENSION * 100) {
      return null;
    }

    return { minX: x, minY: y, width, height };
  }

  static crop(svg: string, region: RenderViewBox): string
  {
    const tree = SvgTreeParser.parse(svg);
    const cropped = SvgMutations.setAttribute(tree, [], "viewBox", `${region.minX} ${region.minY} ${region.width} ${region.height}`);

    return SvgSerializer.serialize(cropped);
  }
}
