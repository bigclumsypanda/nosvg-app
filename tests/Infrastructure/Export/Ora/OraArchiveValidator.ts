import type { OraArchiveEntry } from "./Interfaces/OraArchiveEntry";
import type { OraStackAttributeMap } from "./Interfaces/OraStackAttributeMap";
import type { OraStackNode } from "./Interfaces/OraStackNode";

export class OraArchiveValidator
{
  static parse(bytes: Uint8Array): { readonly entries: readonly OraArchiveEntry[]; fileBytes(name: string): Uint8Array }
  {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const endOffset = OraArchiveValidator.findEndOfCentralDirectory(view, bytes.length);
    const entryCount = view.getUint16(endOffset + 10, true);
    const directoryOffset = view.getUint32(endOffset + 16, true);
    const entries: OraArchiveEntry[] = [];
    let offset = directoryOffset;

    for (let index = 0; index < entryCount; index += 1) {
      if (view.getUint32(offset, true) !== 0x02014b50) {
        throw new Error(`ORA test archive has a corrupt central directory at entry ${index}`);
      }

      const method = view.getUint16(offset + 10, true);
      const compressedSize = view.getUint32(offset + 20, true);
      const uncompressedSize = view.getUint32(offset + 24, true);
      const nameLength = view.getUint16(offset + 28, true);
      const extraLength = view.getUint16(offset + 30, true);
      const commentLength = view.getUint16(offset + 32, true);
      const localHeaderOffset = view.getUint32(offset + 42, true);
      const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength));

      entries.push({ name, method, compressedSize, uncompressedSize, localHeaderOffset });
      offset += 46 + nameLength + extraLength + commentLength;
    }

    return {
      entries,
      fileBytes(name)
      {
        const entry = entries.find((candidate) => candidate.name === name);

        if (entry === undefined) {
          throw new Error(`ORA test archive has no entry '${name}'`);
        }

        if (entry.method !== 0) {
          throw new Error(`ORA test archive entry '${name}' is compressed; the test reader only handles STORE`);
        }

        if (view.getUint32(entry.localHeaderOffset, true) !== 0x04034b50) {
          throw new Error(`ORA test archive entry '${name}' has a corrupt local header`);
        }

        const nameLength = view.getUint16(entry.localHeaderOffset + 26, true);
        const extraLength = view.getUint16(entry.localHeaderOffset + 28, true);
        const dataStart = entry.localHeaderOffset + 30 + nameLength + extraLength;

        return bytes.slice(dataStart, dataStart + entry.uncompressedSize);
      },
    };
  }

  static assertMimetype(entries: readonly OraArchiveEntry[], fileBytes: (name: string) => Uint8Array): void
  {
    if (entries[0]?.name !== "mimetype") {
      throw new Error(`ORA mimetype must be the first ZIP entry, got '${entries[0]?.name ?? "empty archive"}'`);
    }

    if (entries[0]?.method !== 0) {
      throw new Error("ORA mimetype must be stored without compression");
    }

    const bytes = fileBytes("mimetype");
    const expected = new TextEncoder().encode("image/openraster");

    if (bytes.length !== expected.length || !bytes.every((byte, index) => byte === expected[index])) {
      throw new Error("ORA mimetype content must be exactly 'image/openraster'");
    }
  }

  static assertSafeEntryNames(entries: readonly OraArchiveEntry[]): void
  {
    const seen = new Set<string>();

    for (const entry of entries) {
      if (entry.name.length === 0 || entry.name.startsWith("/") || entry.name.includes("\\") || entry.name.split("/").includes("..")) {
        throw new Error(`ORA archive entry '${entry.name}' is not a safe relative path`);
      }

      if (seen.has(entry.name)) {
        throw new Error(`ORA archive entry '${entry.name}' is duplicated`);
      }

      seen.add(entry.name);
    }
  }

  static parseStackXml(xml: string): OraStackNode
  {
    const root = OraArchiveValidator.parseElement(xml, { offset: 0 });

    if (root.node.kind !== "image") {
      throw new Error(`ORA stack.xml root must be <image>, got <${root.node.kind}>`);
    }

    if (root.rest.trim().length > 0) {
      throw new Error("ORA stack.xml has trailing content after the root element");
    }

    return root.node;
  }

  private static parseElement(xml: string, cursor: { offset: number }): { node: OraStackNode; rest: string }
  {
    OraArchiveValidator.skipProlog(xml, cursor);
    const open = OraArchiveValidator.readTag(xml, cursor);

    if (open.closing) {
      throw new Error(`ORA stack.xml has an unexpected closing tag </${open.name}>`);
    }

    const children: OraStackNode[] = [];

    if (!open.selfClosing) {
      for (;;) {
        OraArchiveValidator.skipProlog(xml, cursor);

        if (xml.startsWith("</", cursor.offset)) {
          const close = OraArchiveValidator.readTag(xml, cursor);

          if (close.name !== open.name) {
            throw new Error(`ORA stack.xml mismatched close </${close.name}> for <${open.name}>`);
          }

          break;
        }

        children.push(OraArchiveValidator.parseElement(xml, cursor).node);
      }
    }

    return { node: { kind: open.name, attributes: open.attributes, children }, rest: xml.slice(cursor.offset) };
  }

  private static skipProlog(xml: string, cursor: { offset: number }): void
  {
    for (;;) {
      while (cursor.offset < xml.length && " \t\n\r".includes(xml[cursor.offset]!)) {
        cursor.offset += 1;
      }

      if (xml.startsWith("<?", cursor.offset)) {
        const end = xml.indexOf("?>", cursor.offset);

        if (end < 0) {
          throw new Error("ORA stack.xml has an unterminated declaration");
        }

        cursor.offset = end + 2;

        continue;
      }

      if (xml.startsWith("<!--", cursor.offset)) {
        const end = xml.indexOf("-->", cursor.offset);

        if (end < 0) {
          throw new Error("ORA stack.xml has an unterminated comment");
        }

        cursor.offset = end + 3;

        continue;
      }

      return;
    }
  }

  private static readTag(xml: string, cursor: { offset: number }): {
    name: string;
    attributes: OraStackAttributeMap;
    selfClosing: boolean;
    closing: boolean;
  }
  {
    if (xml[cursor.offset] !== "<") {
      throw new Error(`ORA stack.xml expected a tag at offset ${cursor.offset}`);
    }

    cursor.offset += 1;
    const closing = xml[cursor.offset] === "/";

    if (closing) {
      cursor.offset += 1;
    }

    const name = OraArchiveValidator.readName(xml, cursor);
    const attributes: OraStackAttributeMap = {};

    for (;;) {
      while (cursor.offset < xml.length && " \t\n\r".includes(xml[cursor.offset]!)) {
        cursor.offset += 1;
      }

      const char = xml[cursor.offset];

      if (char === "/" || char === ">") {
        break;
      }

      if (char === undefined) {
        throw new Error("ORA stack.xml ends inside a tag");
      }

      const key = OraArchiveValidator.readName(xml, cursor);

      if (xml[cursor.offset] !== "=") {
        throw new Error(`ORA stack.xml attribute '${key}' has no value`);
      }

      cursor.offset += 1;

      if (xml[cursor.offset] !== '"') {
        throw new Error(`ORA stack.xml attribute '${key}' is not double-quoted`);
      }

      cursor.offset += 1;
      let value = "";

      while (cursor.offset < xml.length && xml[cursor.offset] !== '"') {
        if (xml[cursor.offset] === "&") {
          value += OraArchiveValidator.readEntity(xml, cursor);

          continue;
        }

        value += xml[cursor.offset];
        cursor.offset += 1;
      }

      if (xml[cursor.offset] !== '"') {
        throw new Error(`ORA stack.xml attribute '${key}' is unterminated`);
      }

      cursor.offset += 1;
      attributes[key] = value;
    }

    if (xml[cursor.offset] === "/") {
      cursor.offset += 1;
    }

    if (xml[cursor.offset] !== ">") {
      throw new Error(`ORA stack.xml tag <${name}> is unterminated`);
    }

    cursor.offset += 1;

    return { name, attributes, selfClosing: xml[cursor.offset - 2] === "/", closing };
  }

  private static readName(xml: string, cursor: { offset: number }): string
  {
    let name = "";

    while (cursor.offset < xml.length && /[A-Za-z0-9_.:-]/.test(xml[cursor.offset]!)) {
      name += xml[cursor.offset];
      cursor.offset += 1;
    }

    if (name.length === 0) {
      throw new Error(`ORA stack.xml expected a name at offset ${cursor.offset}`);
    }

    return name;
  }

  private static readEntity(xml: string, cursor: { offset: number }): string
  {
    const end = xml.indexOf(";", cursor.offset);

    if (end < 0) {
      throw new Error("ORA stack.xml has an unterminated entity");
    }

    const entity = xml.slice(cursor.offset, end + 1);
    cursor.offset = end + 1;

    if (entity === "&amp;") {
      return "&";
    }

    if (entity === "&lt;") {
      return "<";
    }

    if (entity === "&gt;") {
      return ">";
    }

    if (entity === "&quot;") {
      return '"';
    }

    if (entity === "&apos;") {
      return "'";
    }

    throw new Error(`ORA stack.xml uses an unsupported entity '${entity}'`);
  }

  private static findEndOfCentralDirectory(view: DataView, length: number): number
  {
    for (let offset = length - 22; offset >= Math.max(0, length - 65558); offset -= 1) {
      if (view.getUint32(offset, true) === 0x06054b50) {
        return offset;
      }
    }

    throw new Error("ORA test archive has no end-of-central-directory record");
  }
}
