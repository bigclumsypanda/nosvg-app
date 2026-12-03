import type { FileDropInput } from "../Interfaces/FileDropInput";
import type { FrameSvgImportSource } from "../Types/FrameSvgImportSource";

export class FileDropNaming
{
  static baseNameOf(path: string): string
  {
    const normalized = path.replaceAll("\\", "/");

    return normalized.slice(normalized.lastIndexOf("/") + 1) || path;
  }

  static importSourceOf(input: FileDropInput): FrameSvgImportSource | null
  {
    if (input.content !== undefined) {
      return { kind: "content", content: input.content, name: input.name };
    }

    return input.path === undefined ? null : { kind: "path", path: input.path };
  }

  static sourceNameOf(source: FrameSvgImportSource): string
  {
    return source.kind === "path" ? FileDropNaming.baseNameOf(source.path) : source.name;
  }
}
