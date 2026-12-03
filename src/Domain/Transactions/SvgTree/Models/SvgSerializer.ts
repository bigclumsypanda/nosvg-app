import { SVG_PROLOG } from "../Config/SvgSerializerDefaults";
import type { SvgElement } from "../Interfaces/SvgElement";
import type { SvgTree } from "../Interfaces/SvgTree";
import type { SvgNode } from "../Types/SvgNode";

export class SvgSerializer
{
  static serialize(tree: SvgTree): string
  {
    return SVG_PROLOG + SvgSerializer.serializeNode(tree.root, 0) + tree.trailing;
  }

  static serializeNode(node: SvgNode, _depth = 0): string
  {
    switch (node.kind) {
      case "text":
        return SvgSerializer.escapeText(node.data);

      case "comment":
        return `<!--${node.data}-->`;

      case "element":
        return SvgSerializer.serializeElement(node);
    }
  }

  static escapeText(value: string): string
  {
    let out = "";

    for (const char of value) {
      if (char === "&") {
        out += "&amp;";
      } else if (char === "<") {
        out += "&lt;";
      } else if (char === ">") {
        out += "&gt;";
      } else {
        out += char;
      }
    }

    return out;
  }

  static escapeAttr(value: string): string
  {
    let out = "";

    for (const char of value) {
      if (char === "&") {
        out += "&amp;";
      } else if (char === "<") {
        out += "&lt;";
      } else if (char === '"') {
        out += "&quot;";
      } else {
        out += char;
      }
    }

    return out;
  }

  static toXml(node: SvgNode): string
  {
    return SvgSerializer.serializeNode(node, 0);
  }

  private static serializeElement(element: SvgElement): string
  {
    let out = `<${element.name}`;

    for (const [name, value] of element.attrs) {
      out += ` ${name}="${SvgSerializer.escapeAttr(value)}"`;
    }

    if (element.children.length === 0) {
      return `${out}/>`;
    }

    out += ">";

    for (const child of element.children) {
      out += SvgSerializer.serializeNode(child, 0);
    }

    return `${out}</${element.name}>`;
  }
}
