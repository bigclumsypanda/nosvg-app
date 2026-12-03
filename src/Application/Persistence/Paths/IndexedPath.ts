// Persist forward-slash paths: relinking is a string operation and needs the same segment boundary on every platform.
export class IndexedPath
{
  static normalize(path: string): string
  {
    const forwardSlashPath = path.replaceAll("\\", "/");

    if (forwardSlashPath === "" || /^\/+$/u.test(forwardSlashPath)) {
      return forwardSlashPath === "" ? "" : "/";
    }

    if (/^[A-Za-z]:\/$/u.test(forwardSlashPath)) {
      return forwardSlashPath;
    }

    return forwardSlashPath.replace(/\/+$/u, "");
  }
}
