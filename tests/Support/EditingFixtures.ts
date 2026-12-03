import { EditTree } from "@/Domain/Editing/Models/EditTree";
import { LayerEditSession } from "@/Domain/Editing/Models/LayerEditSession";
import type { Matrix2D } from "@/Domain/Geometry/Interfaces/Matrix2D";
import { AffineMatrix } from "@/Domain/Geometry/Models/AffineMatrix";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

export function layerElement(markup: string): SvgElement
{
  const node = SvgTreeParser.parseFragment(markup.replace(/>\s+</g, "><").trim());

  if (node.kind !== "element") {
    throw new Error("layer markup must be one element");
  }

  return node;
}

export function editSession(markup: string, base: Matrix2D = AffineMatrix.IDENTITY): LayerEditSession
{
  return new LayerEditSession({ layerId: "layer", isNewLayer: false, root: layerElement(markup), base, takenIds: ["layer"] });
}

export function keyOfId(session: LayerEditSession, id: string): string
{
  const found = EditTree.descendants(session.root).find((entry) => SvgNavigation.getAttribute(entry.node, "id") === id);

  if (found === undefined) {
    throw new Error(`no element with id '${id}'`);
  }

  return EditTree.keyOf(found.node) ?? "";
}

export function markupOf(node: SvgElement): string
{
  return SvgSerializer.toXml(EditTree.strip(node));
}
