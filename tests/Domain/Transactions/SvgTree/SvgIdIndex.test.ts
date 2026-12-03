import { describe, expect, it } from "vitest";

import { SvgIdIndex } from "@/Domain/Transactions/SvgTree/Models/SvgIdIndex";
import { SvgNavigation } from "@/Domain/Transactions/SvgTree/Models/SvgNavigation";
import { SvgTreeParser } from "@/Domain/Transactions/SvgTree/Models/SvgTreeParser";

const ARTWORK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">`
  + `<g data-nosvg-id="a" id="shared"><rect id="dup"/><g data-nosvg-id="b"><circle id="dup"/><path id="shared"/></g></g>`
  + `<g data-nosvg-id="c" id="b"/>`
  + `</svg>`;

describe("SvgIdIndex", () => {
  it("resolves every id to the same element and path as the tree walk, first duplicate winning", () => {
    const tree = SvgTreeParser.parse(ARTWORK);
    const index = SvgIdIndex.of(tree);

    for (const id of ["a", "b", "c", "shared", "dup", "missing"]) {
      expect(index.resolve(id), id).toEqual(SvgNavigation.resolveTarget(tree, id));
      expect(index.byManagedId(id), id).toEqual(SvgNavigation.findByManagedId(tree, id));
    }
  });
});
