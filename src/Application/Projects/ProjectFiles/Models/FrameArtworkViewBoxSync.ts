import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

export class FrameArtworkViewBoxSync
{
  static syncViewBox(artwork: string, viewBox: { readonly minX: number; readonly minY: number; readonly width: number; readonly height: number }): string
  {
    const tree = SvgTreeParser.parse(artwork);
    const synced = SvgMutations.setAttribute(tree, [], "viewBox", `${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`);

    return SvgSerializer.serialize(synced);
  }
}
