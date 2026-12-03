import type { ProjectFile } from "@/Domain/Project/Interfaces/ProjectFile";

import type { ProjectHistoryItem } from "../Types/ProjectHistoryItem";

export class ProjectHistory
{
  private readonly undoStack: ProjectHistoryItem[] = [];
  private readonly redoStack: ProjectHistoryItem[] = [];
  private readonly maxEntries: number;

  constructor(maxEntries = 100)
  {
    this.maxEntries = maxEntries;
  }

  push(item: ProjectHistoryItem): void
  {
    this.undoStack.push(item);

    if (this.undoStack.length > this.maxEntries) {
      this.undoStack.shift();
    }

    this.redoStack.length = 0;
  }

  popUndo(): ProjectHistoryItem | undefined
  {
    const item = this.undoStack.pop();

    if (item !== undefined) {
      this.redoStack.push(item);
    }

    return item;
  }

  popRedo(): ProjectHistoryItem | undefined
  {
    const item = this.redoStack.pop();

    if (item !== undefined) {
      this.undoStack.push(item);
    }

    return item;
  }

  rewriteSnapshots(rewrite: (project: ProjectFile) => ProjectFile): void
  {
    const rewriteItem = (item: ProjectHistoryItem): ProjectHistoryItem => {
      if (item.kind !== "metadata") {
        return item;
      }

      return { ...item, before: rewrite(item.before), after: rewrite(item.after) };
    };

    for (let index = 0; index < this.undoStack.length; index += 1) {
      const item = this.undoStack[index];

      if (item !== undefined) {
        this.undoStack[index] = rewriteItem(item);
      }
    }

    for (let index = 0; index < this.redoStack.length; index += 1) {
      const item = this.redoStack[index];

      if (item !== undefined) {
        this.redoStack[index] = rewriteItem(item);
      }
    }
  }

  get canUndo(): boolean
  {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean
  {
    return this.redoStack.length > 0;
  }
}
