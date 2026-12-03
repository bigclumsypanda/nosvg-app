import type { NoSvgManifest } from "@/Domain/Document/Interfaces/NoSvgManifest";
import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";
import { BASE_LAYER_FALLBACK_NAME, BASE_LAYER_ID } from "../Config/LayerDefaults";
import type { BaseLayerState } from "../Interfaces/BaseLayerState";
import type { BaseNormalization } from "../Types/BaseNormalization";

export class BaseLayer
{
  static readonly ID = BASE_LAYER_ID;

  static hasAnyEditableManagedRoot(state: BaseLayerState): boolean
  {
    return state.artwork.root.children.some((child) => {
      if (child.kind !== "element") {
        return false;
      }

      const id = SvgNavigation.getAttribute(child, DATA_NOSVG_ID);

      return id !== undefined && id.length > 0 && state.manifest.layers[id]?.locked !== true;
    });
  }

  static hasEditableRootLayer(state: BaseLayerState): boolean
  {
    const base = state.artwork.root.children.find((child) => child.kind === "element" && SvgNavigation.getAttribute(child, DATA_NOSVG_ID) === BASE_LAYER_ID);

    if (!base) {
      return false;
    }

    return state.manifest.layers[BASE_LAYER_ID]?.locked !== true;
  }

  static baseLayerName(manifest: {
    readonly document?: { readonly name?: string };
  }): string
  {
    const name = manifest.document?.name?.trim() ?? "";

    return name.length > 0 ? name : BASE_LAYER_FALLBACK_NAME;
  }

  static ensure(state: BaseLayerState, normalization: BaseNormalization = { reparentRoots: false }): BaseLayerState
  {
    const reparentRoots = normalization.reparentRoots === true;
    const root = state.artwork.root;

    const base = root.children.find((child) => child.kind === "element" && SvgNavigation.getAttribute(child, DATA_NOSVG_ID) === BASE_LAYER_ID) as SvgElement | undefined;

    let manifest = state.manifest;
    const baseRecord = manifest.layers[BASE_LAYER_ID];

    if (base !== undefined && (baseRecord === undefined || baseRecord.locked === true)) {
      const layers = { ...manifest.layers };

      if (baseRecord === undefined) {
        layers[BASE_LAYER_ID] = { name: BaseLayer.baseLayerName(manifest) };
      } else {
        const { locked: _locked, ...unlockedRecord } = baseRecord;
        layers[BASE_LAYER_ID] = unlockedRecord;
      }

      manifest = { ...manifest, layers };
    }

    if (!reparentRoots) {
      if (base !== undefined) {
        return { ...state, manifest };
      }

      if (BaseLayer.hasAnyEditableManagedRoot({ manifest, artwork: state.artwork })) {
        return state;
      }

      const emptyBase = BaseLayer.managedBaseNode(root);

      const artwork = {
        ...state.artwork,
        root: { ...root, children: [...root.children, emptyBase] },
      };

      const layers = { ...manifest.layers, [BASE_LAYER_ID]: { name: BaseLayer.baseLayerName(manifest) } };

      return { ...state, manifest: { ...manifest, layers }, artwork };
    }

    return BaseLayer.reparentRoots(state, manifest, root, base);
  }

  private static reparentRoots(state: BaseLayerState, manifest: NoSvgManifest, root: SvgElement, base: SvgElement | undefined): BaseLayerState
  {
    const otherRoots = root.children.filter((child): child is SvgElement => child.kind === "element" && SvgNavigation.getAttribute(child, DATA_NOSVG_ID) !== BASE_LAYER_ID);

    if (base !== undefined && otherRoots.length === 0) {
      return { ...state, manifest };
    }

    const nonElementNodes: SvgNode[] = [];

    for (const child of root.children) {
      if (child.kind !== "element") {
        nonElementNodes.push(child);
      }
    }

    const baseCreated = base === undefined;
    let baseNode = base ?? BaseLayer.managedBaseNode(root);

    if (otherRoots.length > 0) {
      baseNode = { ...baseNode, children: [...baseNode.children, ...otherRoots] };
    }

    if (baseCreated && (manifest.layers[BASE_LAYER_ID] === undefined || manifest.layers[BASE_LAYER_ID]?.locked === true)) {
      manifest = {
        ...manifest,
        layers: { ...manifest.layers, [BASE_LAYER_ID]: { name: BaseLayer.baseLayerName(manifest) } },
      };
    }

    const artwork = {
      ...state.artwork,
      root: { ...root, children: [baseNode, ...nonElementNodes] },
    };

    return { ...state, manifest, artwork };
  }

  private static managedBaseNode(root: SvgElement): SvgElement
  {
    const managedId = BaseLayer.nextAvailableId(BASE_LAYER_ID, BaseLayer.collectAttributeValues(root, DATA_NOSVG_ID));
    const svgId = BaseLayer.nextAvailableId(BASE_LAYER_ID, BaseLayer.collectAttributeValues(root, "id"));

    return {
      kind: "element",
      name: "g",
      attrs: [
        [DATA_NOSVG_ID, managedId],
        ["id", svgId],
      ],
      children: [],
    };
  }

  private static collectAttributeValues(root: SvgElement, attribute: string): Set<string>
  {
    const values = new Set<string>();

    const visit = (element: SvgElement): void => {
      const value = SvgNavigation.getAttribute(element, attribute);

      if (value !== undefined && value.length > 0) {
        values.add(value);
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          visit(child);
        }
      }
    };

    visit(root);

    return values;
  }

  private static nextAvailableId(base: string, used: ReadonlySet<string>): string
  {
    if (!used.has(base)) {
      return base;
    }

    for (let suffix = 2;; suffix += 1) {
      const candidate = `${base}-${suffix}`;

      if (!used.has(candidate)) {
        return candidate;
      }
    }
  }
}
