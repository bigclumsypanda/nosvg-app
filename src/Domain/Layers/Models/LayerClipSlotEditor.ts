import { ElementIdCollector } from "@/Domain/Transactions/Operations/Models/ElementIdCollector";
import type { DocumentOperation } from "@/Domain/Transactions/Operations/Types/DocumentOperation";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { LAYER_CLIP_ATTRIBUTE, LAYER_CLIP_SLOT_ID_SUFFIX } from "../Config/LayerClipConfig";
import type { LayerClipSlotOption } from "../Interfaces/LayerClipSlotOption";
import { LayerClipSlots } from "./LayerClipSlots";

export class LayerClipSlotEditor
{
  static options(artwork: SvgTree, layerId: string): readonly LayerClipSlotOption[]
  {
    const layer = SvgNavigation.resolveTarget(artwork, layerId)?.node;

    if (layer?.name !== "g") {
      return [];
    }

    return LayerClipSlots.candidatesOf(layer).map((element, index) => ({ index, id: SvgNavigation.getAttribute(element, "id"), elementName: element.name }));
  }

  static current(artwork: SvgTree, layerId: string): string | null
  {
    const layer = SvgNavigation.resolveTarget(artwork, layerId)?.node;

    return layer === undefined ? null : LayerClipSlots.slotIdOf(layer);
  }

  static operations(artwork: SvgTree, layerId: string, index: number | null): readonly DocumentOperation[]
  {
    if (index === null) {
      return [{ type: "set_property", targetId: layerId, attribute: LAYER_CLIP_ATTRIBUTE, value: null }];
    }

    const layer = SvgNavigation.resolveTarget(artwork, layerId)?.node;
    const candidate = layer === undefined ? undefined : LayerClipSlots.candidatesOf(layer)[index];

    if (layer === undefined || candidate === undefined) {
      return [];
    }

    const existingId = SvgNavigation.getAttribute(candidate, "id");

    if (existingId !== undefined) {
      return [{ type: "set_property", targetId: layerId, attribute: LAYER_CLIP_ATTRIBUTE, value: `#${existingId}` }];
    }

    const id = LayerClipSlotEditor.freeId(artwork, `${layerId}${LAYER_CLIP_SLOT_ID_SUFFIX}`);
    const stamped = LayerClipSlotEditor.withAttributes(layer, candidate, [["id", id]]);
    const clipping = { ...stamped, attrs: [...stamped.attrs.filter(([name]) => name !== LAYER_CLIP_ATTRIBUTE), [LAYER_CLIP_ATTRIBUTE, `#${id}`] as const] };

    return [{ type: "replace_subtree", targetId: layerId, subtreeXml: SvgSerializer.toXml(clipping) }];
  }

  private static withAttributes(element: SvgElement, target: SvgElement, added: readonly (readonly [string, string])[]): SvgElement
  {
    if (element === target) {
      return { ...element, attrs: [...element.attrs, ...added] };
    }

    const children = element.children.map((child) => child.kind === "element" ? LayerClipSlotEditor.withAttributes(child, target, added) : child);

    return { ...element, children };
  }

  private static freeId(artwork: SvgTree, base: string): string
  {
    const taken = new Set([...ElementIdCollector.collectAllElementIds(artwork), ...ElementIdCollector.collectAllManagedIds(artwork)]);
    let candidate = base;

    for (let suffix = 2; taken.has(candidate); suffix += 1) {
      candidate = `${base}-${suffix}`;
    }

    return candidate;
  }
}
