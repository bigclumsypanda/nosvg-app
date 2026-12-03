import { DATA_NOSVG_ID } from "@/Domain/Transactions/SvgTree/Config/SvgLimits";
import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";

import { LOCAL_REFERENCE } from "../Config/SubtreeExtractionConfig";
import type { SubtreeExtractionWarning } from "../Interfaces/SubtreeExtractionWarning";
import type { SubtreeExtractionPolicy } from "../Types/SubtreeExtractionPolicy";
import { SubtreeDependencyCollector } from "./SubtreeDependencyCollector";
import { SubtreeNodeCompactor } from "./SubtreeNodeCompactor";
import { SubtreeTreeWalker } from "./SubtreeTreeWalker";

export class SubtreeIdRewriter
{
  static rewriteOutputIdsAndReferences(content: readonly SvgElement[], definitions: readonly SvgElement[], warnings: SubtreeExtractionWarning[], policy: SubtreeExtractionPolicy): SvgElement[]
  {
    const idMap = new Map<string, string>();
    const assignedIds = new Map<SvgElement, string>();
    const usedIds = new Set<string>();

    for (const node of [...content, ...definitions]) {
      SubtreeTreeWalker.visitElements(node, [], (element) => {
        const id = SvgNavigation.getAttribute(element, "id");

        if (id === undefined) {
          return;
        }

        const candidate = SubtreeIdRewriter.allocateId(id, usedIds);

        if (idMap.has(id)) {
          warnings.push({
            code: "reference.duplicate",
            message: `duplicate extracted id '${id}' was renamed to '${candidate}'`,
          });
        } else {
          idMap.set(id, candidate);
        }

        assignedIds.set(element, candidate);
        usedIds.add(candidate);
      });
    }

    const rewrittenContent = content.map((node) => SubtreeIdRewriter.rewriteElement(node, idMap, assignedIds, warnings, policy));
    const rewrittenDefinitions = definitions.map((node) => SubtreeIdRewriter.rewriteElement(node, idMap, assignedIds, warnings, policy));

    const definitionContainer: SvgElement[] = rewrittenDefinitions.length === 0 ? [] : [
      {
        kind: "element",
        name: "defs",
        attrs: [],
        children: SubtreeNodeCompactor.compactChildren(rewrittenDefinitions),
      },
    ];

    return [...definitionContainer, ...rewrittenContent];
  }

  static applyPolicy(node: SvgElement, policy: SubtreeExtractionPolicy): SvgElement
  {
    const attrs = policy === "clean-export" ? node.attrs.filter(([name]) => !SubtreeIdRewriter.isPrivateMetadataAttribute(name)) : node.attrs;

    const children = node.children
      .filter((child) => !(child.kind === "element" && child.name === "metadata"))
      .map((child) => (child.kind === "element" ? SubtreeIdRewriter.applyPolicy(child, policy) : child));

    return { ...node, attrs, children };
  }

  private static rewriteElement(
    node: SvgElement,
    idMap: ReadonlyMap<string, string>,
    assignedIds: ReadonlyMap<SvgElement, string>,
    warnings: SubtreeExtractionWarning[],
    policy: SubtreeExtractionPolicy,
  ): SvgElement
  {
    const attrs: Array<readonly [string, string]> = [];

    for (const [name, value] of node.attrs) {
      if (policy === "clean-export" && SubtreeIdRewriter.isPrivateMetadataAttribute(name)) {
        continue;
      }

      if (name === "id") {
        attrs.push([name, assignedIds.get(node) ?? value]);
        continue;
      }

      const rewritten = SubtreeIdRewriter.rewriteReferenceAttribute(name, value, idMap, warnings);

      if (rewritten !== null) {
        attrs.push([name, rewritten]);
      }
    }

    const children = SubtreeNodeCompactor.compactChildren(
      node.children
        .filter((child) => !(policy === "clean-export" && child.kind === "element" && child.name === "metadata"))
        .map((child) => child.kind === "element" ? SubtreeIdRewriter.rewriteElement(child, idMap, assignedIds, warnings, policy) : child),
    );

    return { ...node, attrs, children };
  }

  private static rewriteReferenceAttribute(name: string, value: string, idMap: ReadonlyMap<string, string>, warnings: SubtreeExtractionWarning[]): string | null
  {
    if (name === "href" || name === "xlink:href") {
      if (!value.startsWith("#")) {
        return value;
      }

      const mapped = idMap.get(value.slice(1));

      if (mapped === undefined) {
        SubtreeDependencyCollector.addWarning(warnings, "reference.missing", `local reference '${value}' was removed from '${name}'`);

        return null;
      }

      return `#${mapped}`;
    }

    if (!value.includes("url(")) {
      return value;
    }

    let changed = false;

    const rewritten = value.replace(LOCAL_REFERENCE, (_match, id: string) => {
      const mapped = idMap.get(id);

      if (mapped === undefined) {
        changed = true;

        return "";
      }

      changed = true;

      return `url(#${mapped})`;
    });

    if (!changed) {
      return value;
    }

    const normalized = rewritten.replace(/\s{2,}/g, " ").trim();

    if (normalized.length === 0) {
      SubtreeDependencyCollector.addWarning(warnings, "reference.missing", `local reference in '${name}' was removed`);

      return null;
    }

    return normalized;
  }

  private static isPrivateMetadataAttribute(name: string): boolean
  {
    return name === DATA_NOSVG_ID || name.startsWith("data-nosvg-");
  }

  private static allocateId(sourceId: string, usedIds: ReadonlySet<string>): string
  {
    if (!usedIds.has(sourceId)) {
      return sourceId;
    }

    let suffix = 2;

    for (;;) {
      const suffixText = `-${suffix}`;
      const base = sourceId.slice(0, Math.max(1, 64 - suffixText.length));
      const candidate = `${base}${suffixText}`;

      if (!usedIds.has(candidate)) {
        return candidate;
      }

      suffix += 1;
    }
  }
}
