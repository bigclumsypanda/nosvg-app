import { describe, expect, it } from "vitest";

import type { SvgElement } from "@/Domain/Transactions/SvgTree/Interfaces/SvgElement";
import { SvgMutations } from "@/Domain/Transactions/SvgTree/Models/SvgMutations";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgSerializer } from "@/Domain/Transactions/SvgTree/Models/SvgSerializer";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";
import { FIXTURE_ARTWORK } from "@test/TransactionFixtures";

function elements(node: SvgElement): SvgElement[]
{
  return node.children.filter((child): child is SvgElement => child.kind === "element");
}

function managedChildIndex(parent: SvgElement, id: string): number
{
  return parent.children.findIndex((child) => SvgNavigation.isElement(child) && SvgNavigation.getAttribute(child, "data-nosvg-id") === id);
}

describe("svg-tree — navigation and mutation", () => {
  it("finds elements by managed id and svg id", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const door = SvgNavigation.findByManagedId(tree, "door");
    expect(door).toBeDefined();
    expect(door?.path.length).toBeGreaterThan(0);
    expect(SvgNavigation.findByManagedId(tree, "missing")).toBeUndefined();
    const bySvgId = SvgNavigation.findBySvgId(tree, "wall-body");
    expect(bySvgId?.node.name).toBe("rect");
  });

  it("sets and removes attributes", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const door = SvgNavigation.findByManagedId(tree, "door")!;
    const withFill = SvgMutations.setAttribute(tree, door.path, "fill", "#123456");
    const doorAfter = SvgNavigation.findByManagedId(withFill, "door")!;
    expect(SvgNavigation.getAttribute(doorAfter.node, "fill")).toBe("#123456");
    const without = SvgMutations.setAttribute(withFill, doorAfter.path, "fill", null);
    expect(SvgNavigation.getAttribute(SvgNavigation.findByManagedId(without, "door")!.node, "fill")).toBeUndefined();
  });

  it("inserts, removes and replaces children", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const wall = SvgNavigation.findByManagedId(tree, "wall")!;

    const added = SvgMutations.insertChild(tree, wall.path, 0, {
      kind: "element",
      name: "circle",
      attrs: [["data-nosvg-id", "new-circ"]],
      children: [],
    });

    expect(SvgNavigation.findByManagedId(added, "new-circ")).toBeDefined();
    expect(elements(wall.node)).toHaveLength(3);

    const newCirc = SvgNavigation.findByManagedId(added, "new-circ")!;
    const removed = SvgMutations.removeChild(added, newCirc.path.slice(0, -1), newCirc.path[newCirc.path.length - 1]!);
    expect(SvgNavigation.findByManagedId(removed.tree, "new-circ")).toBeUndefined();
    expect(removed.node.kind).toBe("element");

    const door = SvgNavigation.findByManagedId(tree, "door")!;
    const doorPanelIndex = managedChildIndex(door.node, "door-panel");

    const replaced = SvgMutations.replaceChild(tree, door.path, doorPanelIndex, {
      kind: "element",
      name: "path",
      attrs: [["d", "M0 0"]],
      children: [],
    });

    const doorAfter = SvgNavigation.findByManagedId(replaced.tree, "door")!;
    expect(elements(doorAfter.node)).toHaveLength(1);
    expect(elements(doorAfter.node)[0]!.name).toBe("path");
  });

  it("moves nodes between parents and reorders within one parent", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const wall = SvgNavigation.findByManagedId(tree, "wall")!;
    const door = SvgNavigation.findByManagedId(tree, "door")!;

    const lastIndex = wall.node.children.length - 1;
    const reordered = SvgMutations.moveNode(tree, door.path.slice(0, -1), door.path[door.path.length - 1]!, wall.path, lastIndex);
    const doorAfter = SvgNavigation.findByManagedId(reordered, "door")!;
    expect(elements(wall.node)).toHaveLength(3);
    const wallElementsAfter = elements(SvgNavigation.findByManagedId(reordered, "wall")!.node);
    expect(wallElementsAfter[2]?.name).toBe("g");

    const windowsInReordered = SvgNavigation.findByManagedId(reordered, "windows")!;
    const moved = SvgMutations.moveNode(reordered, doorAfter.path.slice(0, -1), doorAfter.path[doorAfter.path.length - 1]!, windowsInReordered.path, 0);
    const windowsAfter = SvgNavigation.findByManagedId(moved, "windows")!;
    const windowsElements = elements(windowsAfter.node);
    expect(windowsElements).toHaveLength(2);
    expect(SvgNavigation.getAttribute(windowsElements[0]!, "data-nosvg-id")).toBe("door");
    expect(SvgNavigation.getAttribute(windowsElements[1]!, "data-nosvg-id")).toBe("window-glass");
  });

  it("keeps a formatted destination path valid when moving across siblings", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const source = SvgNavigation.findByManagedId(tree, "wall-body")!;
    const destination = SvgNavigation.findByManagedId(tree, "door-panel")!;

    const moved = SvgMutations.moveNode(tree, source.path.slice(0, -1), source.path[source.path.length - 1]!, destination.path, 0);
    const movedSource = SvgNavigation.findByManagedId(moved, "wall-body")!;
    const movedDestination = SvgNavigation.findByManagedId(moved, "door-panel")!;

    expect(movedSource.path.slice(0, -1)).toEqual(movedDestination.path);
  });

  it("groups children into a wrapper and ungroups them back", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const wall = SvgNavigation.findByManagedId(tree, "wall")!;
    const doorIndex = managedChildIndex(wall.node, "door");
    const windowsIndex = managedChildIndex(wall.node, "windows");

    const wrapper: SvgElement = {
      kind: "element",
      name: "g",
      attrs: [["data-nosvg-id", "grouped"]],
      children: [],
    };

    const grouped = SvgMutations.wrapChildren(tree, wall.path, [doorIndex, windowsIndex], wrapper);
    const groupNode = SvgNavigation.findByManagedId(grouped, "grouped")!;
    expect(elements(groupNode.node)).toHaveLength(2);
    expect(SvgNavigation.getAttribute(elements(groupNode.node)[0]!, "data-nosvg-id")).toBe("door");

    const ungrouped = SvgMutations.unwrapNode(grouped, groupNode.path);
    expect(SvgNavigation.findByManagedId(ungrouped.tree, "grouped")).toBeUndefined();
    const wallAfter = SvgNavigation.findByManagedId(ungrouped.tree, "wall")!;
    expect(elements(wallAfter.node)).toHaveLength(3);
    expect(SvgNavigation.findByManagedId(ungrouped.tree, "door")).toBeDefined();
  });

  it("serializes a single node for op payloads", () => {
    const tree = SvgTreeParser.parse(FIXTURE_ARTWORK);
    const door = SvgNavigation.findByManagedId(tree, "door")!;
    const xml = SvgSerializer.toXml(door.node);
    expect(xml).toContain('data-nosvg-id="door"');
    expect(xml.startsWith("<g")).toBe(true);
  });
});
