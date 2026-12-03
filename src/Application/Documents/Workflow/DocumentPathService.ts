import type { NavigationEntry } from "../Interfaces/NavigationEntry";

export class DocumentPathService
{
  static normalizePath(path: string): string
  {
    const normalized = path.replaceAll("\\", "/").replace(/\/+$/, "");

    return /^[A-Za-z]:\//.test(normalized) || normalized.startsWith("//") ? normalized.toLowerCase() : normalized;
  }

  static baseName(path: string): string
  {
    const normalized = path.replaceAll("\\", "/");

    return normalized.slice(normalized.lastIndexOf("/") + 1);
  }

  static buildNavigation(currentId: string, currentPath: string, currentTitle: string): NavigationEntry[]
  {
    return [
      {
        id: currentId,
        filePath: currentPath,
        fileName: DocumentPathService.baseName(currentPath),
        title: currentTitle,
      },
    ];
  }
}
