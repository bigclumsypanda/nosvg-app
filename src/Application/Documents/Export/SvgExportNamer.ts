import type { SelectedAssetExportRequest } from "../Interfaces/SelectedAssetExportRequest";
import type { AssetExportFormat } from "../Types/AssetExportFormat";

export class SvgExportNamer
{
  static suggestedSvgName(name: string): string
  {
    return SvgExportNamer.suggestedAssetName(name, "svg");
  }

  static selectedSuggestedName(input: SelectedAssetExportRequest, layerNames: readonly string[]): string
  {
    const fallback = "Selected asset";
    const defaultName = layerNames.length === 0 ? fallback : layerNames.join(" + ");

    return SvgExportNamer.suggestedAssetName(input.suggestedName ?? defaultName, input.format);
  }

  static suggestedAssetName(name: string, format: AssetExportFormat): string
  {
    const extension = `.${format}`;
    const withoutExtension = name.toLowerCase().endsWith(extension) ? name.slice(0, -extension.length) : name;
    const safeName = SvgExportNamer.sanitizeFileStem(withoutExtension);

    return `${safeName}${extension}`;
  }

  static sanitizeFileStem(name: string): string
  {
    const sanitized = name
      .replace(/[<>:"/\\|?*]/g, "-")
      .split("")
      .map((character) => (character.charCodeAt(0) < 32 ? "-" : character))
      .join("")
      .replace(/\s+/g, " ")
      .replace(/[. ]+$/g, "")
      .trim();

    const nonEmpty = sanitized || "Untitled asset";
    const reserved = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i.test(nonEmpty);

    return `${reserved ? "_" : ""}${nonEmpty.slice(0, 120)}`;
  }
}
