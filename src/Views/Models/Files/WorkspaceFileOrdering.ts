import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";
import { WorkspaceFiles } from "@/Domain/Project/Models/WorkspaceFiles";

import type { WorkspaceFileSort } from "./Types/WorkspaceFileSort";

export class WorkspaceFileOrdering
{
  static apply(files: readonly WorkspaceFile[], query: string, sort: WorkspaceFileSort): readonly WorkspaceFile[]
  {
    const needle = query.trim().toLowerCase();
    const matching = needle.length === 0 ? [...files] : files.filter((file) => file.name.toLowerCase().includes(needle));
    const byName = (left: WorkspaceFile, right: WorkspaceFile): number => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" });

    if (sort === "name") {
      return matching.sort(byName);
    }

    if (sort === "type") {
      return matching.sort((left, right) => (WorkspaceFiles.extension(left.name) ?? "").localeCompare(WorkspaceFiles.extension(right.name) ?? "") || byName(left, right));
    }

    return matching;
  }
}
