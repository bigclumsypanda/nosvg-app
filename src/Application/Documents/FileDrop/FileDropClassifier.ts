import { REFERENCE_IMAGE_EXTENSIONS, SVG_TEXT_PROLOG, SVG_TEXT_ROOT } from "../Config/FileDropConfig";
import type { ClassifiedFileDrop } from "../Interfaces/ClassifiedFileDrop";
import type { FileDropInput } from "../Interfaces/FileDropInput";
import type { FileDropClassification } from "../Types/FileDropClassification";

export class FileDropClassifier
{
  static classify(input: FileDropInput): FileDropClassification
  {
    if (input.error !== undefined) {
      return "unsupported";
    }

    const extension = FileDropClassifier.extensionOf(input.name);

    if (extension === "nosvg") {
      return "nosvg";
    }

    if (extension === "svg" || FileDropClassifier.looksLikeSvg(input.content, input.mimeType)) {
      return "svg";
    }

    if (REFERENCE_IMAGE_EXTENSIONS.has(extension)) {
      return "reference-image";
    }

    return "unsupported";
  }

  static classifyMany(inputs: readonly FileDropInput[]): readonly ClassifiedFileDrop[]
  {
    return inputs.map((input) => ({ ...input, classification: FileDropClassifier.classify(input) }));
  }

  static deduplicate(inputs: readonly FileDropInput[]): readonly FileDropInput[]
  {
    const seen = new Set<string>();
    const unique: FileDropInput[] = [];

    for (const input of inputs) {
      const identity = input.path ?? `${input.name}\u0000${input.content ?? ""}`;

      if (seen.has(identity)) {
        continue;
      }

      seen.add(identity);
      unique.push(input);
    }

    return unique;
  }

  private static extensionOf(name: string): string
  {
    const lastDot = name.lastIndexOf(".");

    return lastDot < 0 ? "" : name.slice(lastDot + 1).toLowerCase();
  }

  private static looksLikeSvg(content: string | undefined, mimeType: string | undefined): boolean
  {
    if (mimeType?.toLowerCase() === "image/svg+xml") {
      return true;
    }

    return content !== undefined && FileDropClassifier.isSvgMarkup(content);
  }

  static isSvgMarkup(text: string): boolean
  {
    return SVG_TEXT_ROOT.test(text.replace(SVG_TEXT_PROLOG, ""));
  }
}
