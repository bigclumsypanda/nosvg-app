import { MAX_XML_DEPTH, MAX_XML_NODES, SVG_NAMESPACE } from "../Config/SvgLimits";
import type { SvgElement } from "../Interfaces/SvgElement";
import type { SvgParseLimits } from "../Interfaces/SvgParseLimits";
import type { SvgTree } from "../Interfaces/SvgTree";
import type { SvgNode } from "../Types/SvgNode";
import { SvgParseError } from "./SvgParseError";
import { SvgSubsetParser } from "./SvgSubsetParser";

// Mirrors native `canonical_xml` (src-tauri/src/format/svg.rs); accepts only that canonical subset.
export class SvgTreeParser
{
  static parse(xml: string, limits?: SvgParseLimits): SvgTree
  {
    const parser = new SvgSubsetParser(xml, limits?.maxDepth ?? MAX_XML_DEPTH, limits?.maxNodes ?? MAX_XML_NODES);
    parser.skipProlog();
    const nodes = parser.parseNodes(true);
    parser.skipWhitespaceOnly();

    let trailing = "";
    let sawElement = false;

    for (const node of nodes) {
      if (node.kind === "element") {
        sawElement = true;
      } else if (node.kind === "text") {
        if (!sawElement) {
          if (/\S/.test(node.data)) {
            throw new SvgParseError("non-whitespace content before the root element");
          }
        } else {
          trailing += node.data;

          if (/\S/.test(node.data)) {
            throw new SvgParseError("non-whitespace content after the root element");
          }
        }
      } else if (sawElement) {
        throw new SvgParseError("content after the root element is not whitespace");
      }
    }

    const root = nodes.find((node): node is SvgElement => node.kind === "element");

    if (root === undefined) {
      throw new SvgParseError("artwork.svg has no root <svg> element");
    }

    if (root.name !== "svg") {
      throw new SvgParseError(`artwork.svg root must be <svg>, got <${root.name}>`);
    }

    SvgTreeParser.assertNamespaces(root);

    if (parser.pos !== parser.input.length) {
      throw new SvgParseError(`unexpected content after the root element at offset ${parser.pos}`);
    }

    return { root, trailing };
  }

  static parseFragment(xml: string, limits?: SvgParseLimits): SvgNode
  {
    const parser = new SvgSubsetParser(xml, limits?.maxDepth ?? MAX_XML_DEPTH, limits?.maxNodes ?? MAX_XML_NODES);
    parser.skipProlog();
    const nodes = parser.parseNodes(true);
    parser.skipWhitespaceOnly();

    if (parser.pos !== parser.input.length) {
      throw new SvgParseError(`unexpected content after the fragment at offset ${parser.pos}`);
    }

    if (nodes.length === 0) {
      throw new SvgParseError("empty fragment");
    }

    if (nodes.length === 1) {
      return nodes[0]!;
    }

    return { kind: "element", name: "g", attrs: [], children: nodes };
  }

  private static assertNamespaces(root: SvgElement): void
  {
    const declared = new Map<string | null, string>();
    const stack: SvgElement[] = [root];

    while (stack.length > 0) {
      const element = stack.pop()!;

      for (const [name, value] of element.attrs) {
        if (name === "xmlns") {
          declared.set(null, value);
        } else if (name.startsWith("xmlns:")) {
          declared.set(name.slice(6), value);
        }
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          stack.push(child);
        }
      }
    }

    const requirePrefix = (qualified: string, what: string): void => {
      const separator = qualified.indexOf(":");

      if (separator < 0) {
        return;
      }

      const prefix = qualified.slice(0, separator);

      if (!declared.has(prefix)) {
        throw new SvgParseError(`${what} uses undeclared namespace prefix '${prefix}'`);
      }
    };

    const defaultNs = declared.get(null);

    if (root.name.includes(":")) {
      requirePrefix(root.name, "root element");
      const prefix = root.name.slice(0, root.name.indexOf(":"));

      if (declared.get(prefix) !== SVG_NAMESPACE) {
        throw new SvgParseError("artwork.svg root must be in the SVG namespace");
      }
    } else if (defaultNs !== SVG_NAMESPACE) {
      throw new SvgParseError("artwork.svg root must declare the SVG namespace");
    }

    const stack2: SvgElement[] = [root];

    while (stack2.length > 0) {
      const element = stack2.pop()!;
      requirePrefix(element.name, `element <${element.name}>`);

      for (const [name] of element.attrs) {
        if (name === "xmlns" || name.startsWith("xmlns:")) {
          continue;
        }

        requirePrefix(name, `attribute '${name}'`);
      }

      for (const child of element.children) {
        if (child.kind === "element") {
          stack2.push(child);
        }
      }
    }
  }
}
