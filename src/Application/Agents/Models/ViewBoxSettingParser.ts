export class ViewBoxSettingParser
{
  static parse(value: string): {
    minX: number;
    minY: number;
    width: number;
    height: number;
  }
  {
    const parts = value
      .trim()
      .split(/[\s,]+/)
      .map((part) => Number(part));

    if (
      parts.length !== 4
      || parts.some((part) => typeof part !== "number" || !Number.isFinite(part))
    ) {
      throw new Error(`invalid document setting: viewBox must be 'minX minY width height' (for example '0 0 200 120'), got '${value}'`);
    }

    const [minX, minY, width, height] = parts as [number, number, number, number];

    if (width <= 0 || height <= 0) {
      throw new Error("invalid document setting: viewBox width/height must be positive");
    }

    return { minX, minY, width, height };
  }
}
