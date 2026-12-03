import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

export class DrawingRasterVariant
{
  static hideLayer(artwork: string, layerId: string): string
  {
    try {
      const tree = SvgTreeParser.parse(artwork);
      const target = SvgNavigation.findByManagedId(tree, layerId);

      if (target === undefined) {
        return artwork;
      }

      return SvgSerializer.serialize(SvgMutations.setAttribute(tree, target.path, "display", "none"));
    } catch {
      return artwork;
    }
  }
}
