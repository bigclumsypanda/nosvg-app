import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import type { SvgTree } from "@/Domain/Transactions/SvgTree/Interfaces/SvgTree";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import type { SvgNode } from "@/Domain/Transactions/SvgTree/Types/SvgNode";

import type { CleanSvgArtwork } from "../Interfaces/CleanSvgArtwork";
import { SvgExportError } from "./SvgExportError";

export class SvgExportCleaner
{
  private static readonly SVG_REFERENCE_PATTERN = /url\(\s*#([A-Za-z0-9._:-]+)\s*\)/g;
  private static readonly SVG_ID_PATTERN = /^#[A-Za-z0-9._:-]+$/;
  private static readonly SVG_HREF_ATTRIBUTES = new Set(["href", "xlink:href"]);

  static clean(svg: string): CleanSvgArtwork
  {
    const tree = SvgTreeParser.parse(svg);
    const definitionIds = SvgExportCleaner.collectElementsById(tree.root);
    const requiredDefinitionIds = SvgExportCleaner.collectRootReferences(tree.root);
    SvgExportCleaner.addDefinitionReferences(definitionIds, requiredDefinitionIds);

    const cleanedRoot = SvgExportCleaner.cleanElement(tree.root, requiredDefinitionIds);
    const cleanedTree: SvgTree = { root: cleanedRoot, trailing: tree.trailing };
    const dangling = SvgExportCleaner.findDanglingReferences(cleanedRoot);

    if (dangling.length > 0) {
      throw new SvgExportError(`export contains dangling internal reference(s): ${dangling.map((id) => `#${id}`).join(", ")}`, [], "dangling-references");
    }

    return {
      svg: SvgSerializer.serialize(cleanedTree),
      viewBox: SvgNavigation.getAttribute(cleanedRoot, "viewBox") ?? null,
      width: SvgNavigation.getAttribute(cleanedRoot, "width") ?? null,
      height: SvgNavigation.getAttribute(cleanedRoot, "height") ?? null,
      preserveAspectRatio: SvgNavigation.getAttribute(cleanedRoot, "preserveAspectRatio") ?? null,
    };
  }

  private static cleanElement(element: SvgElement, requiredDefinitionIds: ReadonlySet<string>): SvgElement
  {
    const children: SvgNode[] = [];

    for (const child of element.children) {
      if (element.name === "defs") {
        if (
          child.kind === "element"
          && SvgExportCleaner.containsRequiredId(child, requiredDefinitionIds)
          && child.name !== "metadata"
        ) {
          const cleaned = SvgExportCleaner.cleanElement(child, requiredDefinitionIds);

          if (cleaned.name !== "defs" || SvgExportCleaner.hasElementChild(cleaned)) {
            children.push(cleaned);
          }
        }

        continue;
      }

      if (child.kind === "comment") {
        continue;
      }

      if (child.kind !== "element") {
        children.push(child);
        continue;
      }

      if (child.name === "metadata") {
        continue;
      }

      const cleaned = SvgExportCleaner.cleanElement(child, requiredDefinitionIds);

      if (cleaned.name !== "defs" || SvgExportCleaner.hasElementChild(cleaned)) {
        children.push(cleaned);
      }
    }

    return {
      kind: "element",
      name: element.name,
      attrs: element.attrs.filter(([name]) => !name.startsWith("data-nosvg-")),
      children,
    };
  }

  private static collectElementsById(root: SvgElement): ReadonlyMap<string, SvgElement>
  {
    const elements = new Map<string, SvgElement>();

    SvgExportCleaner.visitElements(root, (element) => {
      const id = SvgNavigation.getAttribute(element, "id");

      if (id !== undefined) {
        elements.set(id, element);
      }
    });

    return elements;
  }

  private static collectRootReferences(root: SvgElement): Set<string>
  {
    const references = new Set<string>();

    SvgExportCleaner.visitOutsideDefinitions(root, false, (element) => {
      if (element.name === "metadata") {
        return;
      }

      SvgExportCleaner.addReferencesFromElement(element, references);
    });

    return references;
  }

  private static addDefinitionReferences(elementsById: ReadonlyMap<string, SvgElement>, requiredIds: Set<string>): void
  {
    const processed = new Set<string>();
    const pending = [...requiredIds];

    while (pending.length > 0) {
      const id = pending.pop()!;

      if (processed.has(id)) {
        continue;
      }

      processed.add(id);
      const element = elementsById.get(id);

      if (element === undefined) {
        continue;
      }

      const references = new Set<string>();
      SvgExportCleaner.addReferencesFromElement(element, references);

      for (const reference of references) {
        if (!requiredIds.has(reference)) {
          requiredIds.add(reference);
          pending.push(reference);
        }
      }
    }
  }

  private static addReferencesFromElement(element: SvgElement, references: Set<string>): void
  {
    for (const [name, value] of element.attrs) {
      let match = SvgExportCleaner.SVG_REFERENCE_PATTERN.exec(value);

      while (match !== null) {
        references.add(match[1]!);
        match = SvgExportCleaner.SVG_REFERENCE_PATTERN.exec(value);
      }

      SvgExportCleaner.SVG_REFERENCE_PATTERN.lastIndex = 0;

      if (SvgExportCleaner.SVG_HREF_ATTRIBUTES.has(name) && SvgExportCleaner.SVG_ID_PATTERN.test(value.trim())) {
        references.add(value.trim().slice(1));
      }
    }
  }

  private static findDanglingReferences(root: SvgElement): string[]
  {
    const ids = new Set<string>();
    const references = new Set<string>();

    SvgExportCleaner.visitElements(root, (element) => {
      const id = SvgNavigation.getAttribute(element, "id");

      if (id !== undefined) {
        ids.add(id);
      }

      SvgExportCleaner.addReferencesFromElement(element, references);
    });

    return [...references].filter((id) => !ids.has(id)).sort();
  }

  private static containsRequiredId(element: SvgElement, requiredIds: ReadonlySet<string>): boolean
  {
    const id = SvgNavigation.getAttribute(element, "id");

    if (id !== undefined && requiredIds.has(id)) {
      return true;
    }

    return element.children.some((child) => child.kind === "element" && SvgExportCleaner.containsRequiredId(child, requiredIds));
  }

  private static hasElementChild(element: SvgElement): boolean
  {
    return element.children.some((child) => child.kind === "element");
  }

  private static visitElements(root: SvgElement, visit: (element: SvgElement) => void): void
  {
    visit(root);

    for (const child of root.children) {
      if (child.kind === "element") {
        SvgExportCleaner.visitElements(child, visit);
      }
    }
  }

  private static visitOutsideDefinitions(element: SvgElement, insideDefinitions: boolean, visit: (element: SvgElement) => void): void
  {
    if (element.name === "metadata") {
      return;
    }

    const currentInsideDefinitions = insideDefinitions || element.name === "defs";

    if (!currentInsideDefinitions) {
      visit(element);
    }

    for (const child of element.children) {
      if (child.kind === "element") {
        SvgExportCleaner.visitOutsideDefinitions(child, currentInsideDefinitions, visit);
      }
    }
  }
}
