import { IndexedPath } from "@/Application/Persistence/Paths/IndexedPath";

export class HomePathResolver
{
  static baseName(path: string): string
  {
    const normalized = IndexedPath.normalize(path);
    const slash = normalized.lastIndexOf("/");

    return slash < 0 ? normalized : normalized.slice(slash + 1);
  }

  static parentDirectory(path: string): string
  {
    const normalized = IndexedPath.normalize(path);
    const slash = normalized.lastIndexOf("/");

    return slash <= 0 ? normalized.slice(0, Math.max(1, slash)) : normalized.slice(0, slash);
  }
}
