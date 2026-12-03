import { DocumentPathService } from "@/Application/Documents/Workflow/DocumentPathService";

export class ProjectBranchNamer
{
  static suggestedName(projectName: string, copyWord = "copy"): string
  {
    const trimmed = projectName.trim();

    if (trimmed.length === 0) {
      return copyWord;
    }

    return `${trimmed} ${copyWord}`;
  }

  static nameFromPath(path: string): string
  {
    const base = DocumentPathService.baseName(path);

    if (base.toLowerCase().endsWith(".nosvg")) {
      return base.slice(0, -".nosvg".length);
    }

    return base;
  }
}
