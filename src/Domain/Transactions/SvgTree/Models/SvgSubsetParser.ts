import type { SvgComment } from "../Interfaces/SvgComment";
import type { SvgElement } from "../Interfaces/SvgElement";
import type { SvgNode } from "../Types/SvgNode";
import { SvgEntityDecoder } from "./SvgEntityDecoder";
import { SvgParseError } from "./SvgParseError";

export class SvgSubsetParser
{
  readonly input: string;
  pos = 0;
  private depth = 0;
  private nodes = 0;
  private readonly maxDepth: number;
  private readonly maxNodes: number;

  constructor(input: string, maxDepth: number, maxNodes: number)
  {
    this.input = input;
    this.maxDepth = maxDepth;
    this.maxNodes = maxNodes;
  }

  skipProlog(): void
  {
    if (this.input.startsWith("<?", this.pos)) {
      const end = this.input.indexOf("?>", this.pos);

      if (end < 0) {
        throw new SvgParseError("unterminated <?xml?> prolog");
      }

      this.pos = end + 2;
    }
  }

  skipWhitespaceOnly(): void
  {
    while (this.pos < this.input.length && /\s/.test(this.input[this.pos]!)) {
      this.pos += 1;
    }
  }

  parseNodes(rootLevel: boolean): SvgNode[]
  {
    const nodes: SvgNode[] = [];

    for (;;) {
      if (this.pos >= this.input.length) {
        if (rootLevel) {
          return nodes;
        }

        throw new SvgParseError("unexpected end of input: unclosed element");
      }

      if (this.input.startsWith("</", this.pos)) {
        if (rootLevel) {
          throw new SvgParseError("unexpected closing tag at document level");
        }

        return nodes;
      }

      if (this.input[this.pos] !== "<") {
        const start = this.pos;
        const end = this.input.indexOf("<", this.pos);
        this.pos = end < 0 ? this.input.length : end;
        this.countNode();

        nodes.push({
          kind: "text",
          data: SvgEntityDecoder.decode(this.input.slice(start, this.pos)),
        });

        continue;
      }

      if (this.input.startsWith("<!--", this.pos)) {
        nodes.push(this.parseComment());
        continue;
      }

      if (this.input.startsWith("<![CDATA[", this.pos)) {
        throw new SvgParseError("CDATA is not part of the canonical SVG subset");
      }

      if (this.input.startsWith("<!", this.pos)) {
        throw new SvgParseError("doctype/entity declarations are not allowed");
      }

      if (this.input.startsWith("<?", this.pos)) {
        throw new SvgParseError("processing instructions are not part of the canonical subset");
      }

      nodes.push(this.parseElement());
    }
  }

  parseComment(): SvgComment
  {
    this.pos += 4;
    const end = this.input.indexOf("-->", this.pos);

    if (end < 0) {
      throw new SvgParseError("unterminated comment");
    }

    const data = this.input.slice(this.pos, end);
    this.pos = end + 3;
    this.countNode();

    return { kind: "comment", data };
  }

  parseElement(): SvgElement
  {
    this.depth += 1;

    if (this.depth > this.maxDepth) {
      throw new SvgParseError(`artwork exceeds the nesting limit (${this.maxDepth} levels)`);
    }

    try {
      return this.parseElementInner();
    } finally {
      this.depth -= 1;
    }
  }

  expectCloseTag(name: string): void
  {
    if (!this.input.startsWith("</", this.pos)) {
      throw new SvgParseError(`element <${name}> is not closed`);
    }

    this.pos += 2;
    const closeName = this.readName("closing tag name");
    this.skipSpace();

    if (this.input[this.pos] !== ">") {
      throw new SvgParseError(`closing tag for <${name}> is malformed`);
    }

    if (closeName !== name) {
      throw new SvgParseError(`closing tag </${closeName}> does not match <${name}>`);
    }

    this.pos += 1;
  }

  readName(what: string): string
  {
    const start = this.pos;

    while (this.pos < this.input.length && /[A-Za-z0-9_.:-]/.test(this.input[this.pos]!)) {
      this.pos += 1;
    }

    if (this.pos === start) {
      throw new SvgParseError(`expected ${what} at offset ${this.pos}`);
    }

    return this.input.slice(start, this.pos);
  }

  skipSpace(): void
  {
    while (this.pos < this.input.length && /\s/.test(this.input[this.pos]!)) {
      this.pos += 1;
    }
  }

  private countNode(): void
  {
    this.nodes += 1;

    if (this.nodes > this.maxNodes) {
      throw new SvgParseError(`artwork exceeds the node limit (${this.maxNodes})`);
    }
  }

  private parseElementInner(): SvgElement
  {
    this.pos += 1;
    const name = this.readName("element name");
    const attrs: Array<[string, string]> = [];

    for (;;) {
      this.skipSpace();

      if (this.pos >= this.input.length) {
        throw new SvgParseError(`unterminated <${name}> tag`);
      }

      if (this.input.startsWith("/>", this.pos)) {
        this.pos += 2;
        this.countNode();

        return { kind: "element", name, attrs, children: [] };
      }

      if (this.input[this.pos] === ">") {
        this.pos += 1;
        const children = this.parseNodes(false);
        this.expectCloseTag(name);
        this.countNode();

        return { kind: "element", name, attrs, children };
      }

      const attrName = this.readName("attribute name");
      this.skipSpace();

      if (this.input[this.pos] !== "=") {
        throw new SvgParseError(`attribute '${attrName}' on <${name}> is missing '='`);
      }

      this.pos += 1;
      this.skipSpace();
      const quote = this.input[this.pos];

      if (quote !== '"' && quote !== "'") {
        throw new SvgParseError(`attribute '${attrName}' on <${name}> is not quoted`);
      }

      this.pos += 1;
      const valueEnd = this.input.indexOf(quote, this.pos);

      if (valueEnd < 0) {
        throw new SvgParseError(`attribute '${attrName}' on <${name}> is unterminated`);
      }

      attrs.push([attrName, SvgEntityDecoder.decode(this.input.slice(this.pos, valueEnd))]);
      this.pos = valueEnd + 1;
    }
  }
}
