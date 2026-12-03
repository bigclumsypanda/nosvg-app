import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import type { WorkspaceFileType } from "@/Domain/Project/Interfaces/WorkspaceFileType";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import { MCP_DIAGNOSTIC_MAX_CHARS, MCP_STRUCTURED_NAME_DEPTH } from "../Config/McpConfig";
import type { McpCallResult } from "../Interfaces/McpCallResult";
import type { McpContentBlock } from "../Interfaces/McpContentBlock";
import type { McpReceivedFile } from "../Interfaces/McpReceivedFile";
import type { McpResultFileStore } from "../Interfaces/McpResultFileStore";

export class McpResultFiles
{
  static async keep(result: McpCallResult, store: McpResultFileStore, toolName: string): Promise<McpCallResult>
  {
    const found = McpResultFiles.collect(result, toolName);

    if (found.files.length === 0 && found.problems.length === 0) {
      return result;
    }

    const kept = found.files.length === 0 ? { files: [], problems: [] } : await store.keep(found.files);

    return { ...result, kept: { files: kept.files, problems: [...found.problems, ...kept.problems] } };
  }

  private static collect(result: McpCallResult, toolName: string): { readonly files: McpReceivedFile[]; readonly problems: string[] }
  {
    const files: McpReceivedFile[] = [];
    const problems: string[] = [];
    const pictures = result.content.filter((block) => block.type === "image").length;
    const namesGiven = McpResultFiles.namesIn(result.structuredContent, 0);
    let picture = 0;

    for (const block of result.content) {
      const found = McpResultFiles.fileOf(block, { toolName, namesGiven: McpResultFiles.namesFor(picture, pictures, namesGiven) });

      picture += block.type === "image" ? 1 : 0;

      if (found === null) {
        continue;
      }

      if (typeof found === "string") {
        problems.push(found);

        continue;
      }

      files.push(found);
    }

    return { files, problems };
  }

  private static fileOf(block: McpContentBlock, naming: { readonly toolName: string; readonly namesGiven: readonly string[] }): McpReceivedFile | string | null
  {
    if (block.type === "image") {
      const type = WorkspaceFiles.typeOf({ mediaType: block.mimeType });

      if (type === undefined) {
        const extension = McpResultFiles.otherPictureExtension(block.mimeType);

        return extension === null ? `a ${McpResultFiles.shortened(block.mimeType || "picture")} is not a picture` : McpResultFiles.decoded(`${naming.toolName}.${extension}`, block.dataBase64);
      }

      const name = naming.namesGiven.find((candidate) => WorkspaceFiles.typeOfName(candidate) === type) ?? `${naming.toolName}.${type.extension}`;

      return McpResultFiles.decoded(name, block.dataBase64);
    }

    if (block.type !== "resource") {
      return null;
    }

    const base = McpResultFiles.baseName(block.uri);
    const type = block.mimeType === null ? WorkspaceFiles.typeOfName(base) : WorkspaceFiles.typeOf({ mediaType: block.mimeType });

    if (type === undefined) {
      const extension = block.mimeType === null ? null : McpResultFiles.otherPictureExtension(block.mimeType);

      if (block.blobBase64 === null) {
        return null;
      }

      if (extension !== null) {
        return McpResultFiles.decoded(`${WorkspaceFiles.stem(base) || naming.toolName}.${extension}`, block.blobBase64);
      }

      return `${McpResultFiles.shortened(block.uri)} (${McpResultFiles.shortened(block.mimeType ?? "unknown type")}) is not a type project files hold`;
    }

    const name = McpResultFiles.named(base, type, naming.toolName);

    return block.blobBase64 === null ? { name, bytes: new TextEncoder().encode(block.text ?? "") } : McpResultFiles.decoded(name, block.blobBase64);
  }

  private static decoded(name: string, dataBase64: string): McpReceivedFile | string
  {
    try {
      return { name, bytes: DocumentReadEncoding.decodeBase64(dataBase64) };
    } catch {
      return `${name}: the server sent data that is not base64`;
    }
  }

  private static named(base: string, type: WorkspaceFileType, toolName: string): string
  {
    if (base.length === 0) {
      return `${toolName}.${type.extension}`;
    }

    return WorkspaceFiles.typeOfName(base) === type ? base : `${WorkspaceFiles.stem(base)}.${type.extension}`;
  }

  private static otherPictureExtension(mimeType: string): string | null
  {
    const subtype = /^image\/([a-z0-9.+-]+)$/iu.exec(mimeType.trim())?.[1]?.split("+")[0]?.replace(/[^a-z0-9]/giu, "").toLowerCase() ?? "";

    return subtype.length === 0 ? null : subtype;
  }

  private static shortened(value: string): string
  {
    return value.length <= MCP_DIAGNOSTIC_MAX_CHARS ? value : `${value.slice(0, MCP_DIAGNOSTIC_MAX_CHARS)}…`;
  }

  private static baseName(uri: string): string
  {
    const path = uri.split(/[?#]/u)[0] ?? "";
    const last = path.slice(path.lastIndexOf("/") + 1);

    try {
      return decodeURIComponent(last).trim();
    } catch {
      return last.trim();
    }
  }

  private static namesFor(index: number, pictures: number, names: readonly string[]): readonly string[]
  {
    if (names.length === pictures) {
      return names.slice(index, index + 1);
    }

    return pictures === 1 ? names : [];
  }

  private static namesIn(value: unknown, depth: number): string[]
  {
    if (typeof value === "string") {
      const name = McpResultFiles.baseName(value);

      return WorkspaceFiles.typeOfName(name) === undefined ? [] : [name];
    }

    if (typeof value !== "object" || value === null || depth >= MCP_STRUCTURED_NAME_DEPTH) {
      return [];
    }

    const nested = Object.values(value).flatMap((entry) => McpResultFiles.namesIn(entry, depth + 1));

    return [...new Set(nested)];
  }
}
