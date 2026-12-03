import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

export class SubtreeManagedId
{
  static read(subtreeXml: string): string | null
  {
    const node = SvgTreeParser.parseFragment(subtreeXml);

    if (node.kind !== "element") {
      return null;
    }

    return SvgNavigation.getAttribute(node, DATA_NOSVG_ID) ?? null;
  }
}
