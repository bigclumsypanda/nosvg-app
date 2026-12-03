import type { RenderEffectScene } from "../Interfaces/RenderEffectScene";
import { RenderSceneMargins } from "./RenderSceneMargins";

// Model image inputs drop alpha onto black, so dark artwork on transparency would arrive as a black square.
export class RenderTransparencyBackdrop
{
  private static readonly tile = 16;

  static apply(scene: RenderEffectScene): RenderEffectScene
  {
    const { width, height, content } = RenderSceneMargins.grow(scene, { left: 0, top: 0 });
    const tile = RenderTransparencyBackdrop.tile;
    const pair = tile * 2;

    const svg = [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
      `<defs><pattern id="nosvg-render-backdrop" width="${pair}" height="${pair}" patternUnits="userSpaceOnUse">`,
      `<rect width="${pair}" height="${pair}" fill="#ffffff"/><rect width="${tile}" height="${tile}" fill="#e8e8e8"/><rect x="${tile}" y="${tile}" width="${tile}" height="${tile}" fill="#e8e8e8"/>`,
      `</pattern></defs><rect width="${width}" height="${height}" fill="url(#nosvg-render-backdrop)"/>`,
      content,
      "</svg>",
    ].join("");

    return { ...scene, svg };
  }
}
