import { PICTURE_MAGNIFIER } from "@/Application/Chat/Config/PictureMagnifierConfig";
import type { MagnifierRequest } from "@/Application/Chat/Interfaces/MagnifierRequest";
import type { PicturePoint } from "@/Application/Chat/Interfaces/PicturePoint";
import type { PictureRegion } from "@/Application/Chat/Interfaces/PictureRegion";

export class MagnifierArguments
{
  private static readonly POINT = { type: "object", properties: { x: { type: "number" }, y: { type: "number" } }, required: ["x", "y"] } as const;

  static readonly properties = {
    region: {
      type: "object",
      description:
        `Magnifier: only this rectangle, in the picture's reported width × height, drawn ${PICTURE_MAGNIFIER.outputSide}px on its long side from the original (small pictures enlarge too), with its main colors as hex.`,
      properties: { x: { type: "number" }, y: { type: "number" }, width: { type: "number", exclusiveMinimum: 0 }, height: { type: "number", exclusiveMinimum: 0 } },
      required: ["x", "y", "width", "height"],
    },
    grid: { type: "boolean", description: "Rulers and lines in the same coordinates over the magnified image, to read positions for the next region." },
    pick: { type: "array", maxItems: PICTURE_MAGNIFIER.maxPicks, items: MagnifierArguments.POINT, description: "Eyedropper: the exact color at each point." },
  } as const;

  static validate(input: Readonly<Record<string, unknown>>): string | null
  {
    const { region, grid, pick } = input;

    if (region !== undefined && MagnifierArguments.region(region) === null) {
      return "region must be {x, y, width, height} in the picture's reported width and height, with a positive width and height";
    }

    if (grid !== undefined && typeof grid !== "boolean") {
      return "grid must be true or false";
    }

    if (pick !== undefined && (!Array.isArray(pick) || pick.length > PICTURE_MAGNIFIER.maxPicks || pick.some((point) => MagnifierArguments.point(point) === null))) {
      return `pick must be up to ${PICTURE_MAGNIFIER.maxPicks} points {x, y} in the picture's reported width and height`;
    }

    return null;
  }

  static request(input: Readonly<Record<string, unknown>>): MagnifierRequest | null
  {
    const region = MagnifierArguments.region(input["region"]);
    const grid = input["grid"] === true;
    const pick = Array.isArray(input["pick"]) ? input["pick"].map((point) => MagnifierArguments.point(point)).filter((point) => point !== null) : [];

    if (region === null && !grid && pick.length === 0) {
      return null;
    }

    return { region, grid, pick };
  }

  private static region(value: unknown): PictureRegion | null
  {
    const point = MagnifierArguments.point(value);
    const { width, height } = (value ?? {}) as Record<string, unknown>;

    if (point === null || typeof width !== "number" || typeof height !== "number" || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return null;
    }

    return { ...point, width, height };
  }

  private static point(value: unknown): PicturePoint | null
  {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return null;
    }

    const { x, y } = value as Record<string, unknown>;

    return typeof x === "number" && typeof y === "number" && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
}
