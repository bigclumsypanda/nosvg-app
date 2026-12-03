import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

import type { RenderEffectScene } from "../Interfaces/RenderEffectScene";

export class RenderSceneMargins
{
  static grow(
    scene: RenderEffectScene,
    margins: { readonly left: number; readonly top: number },
  ): { readonly width: number; readonly height: number; readonly artwork: RenderEffectScene["artwork"]; readonly content: string }
  {
    const root = SvgTreeParser.parse(scene.svg).root;
    const placement = new Map<string, string>([["x", String(margins.left)], ["y", String(margins.top)], ["width", String(scene.width)], ["height", String(scene.height)]]);
    const attrs = root.attrs.filter(([name]) => !placement.has(name));

    if (!attrs.some(([name]) => name === "viewBox")) {
      attrs.push(["viewBox", `0 0 ${scene.width} ${scene.height}`]);
    }

    const content = SvgSerializer.serializeNode({ ...root, attrs: [...attrs, ...placement] });

    return {
      width: scene.width + margins.left,
      height: scene.height + margins.top,
      artwork: { ...scene.artwork, x: scene.artwork.x + margins.left, y: scene.artwork.y + margins.top },
      content,
    };
  }
}
