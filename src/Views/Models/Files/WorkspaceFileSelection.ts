import type { WorkspaceFile } from "@/Domain/Project/Interfaces/WorkspaceFile";

export class WorkspaceFileSelection
{
  static readonly empty = new WorkspaceFileSelection(new Set(), null);

  readonly ids: ReadonlySet<string>;
  readonly anchor: string | null;

  private constructor(ids: ReadonlySet<string>, anchor: string | null)
  {
    this.ids = ids;
    this.anchor = anchor;
  }

  static of(ids: Iterable<string>, anchor: string | null = null): WorkspaceFileSelection
  {
    const set = new Set(ids);

    return new WorkspaceFileSelection(set, anchor ?? [...set].at(-1) ?? null);
  }

  click(shown: readonly WorkspaceFile[], id: string, keys: { readonly toggle: boolean; readonly range: boolean }): WorkspaceFileSelection
  {
    if (keys.range && this.anchor !== null) {
      const from = shown.findIndex((file) => file.id === this.anchor);
      const to = shown.findIndex((file) => file.id === id);

      if (from >= 0 && to >= 0) {
        const run = shown.slice(Math.min(from, to), Math.max(from, to) + 1).map((file) => file.id);

        return new WorkspaceFileSelection(new Set(keys.toggle ? [...this.ids, ...run] : run), this.anchor);
      }
    }

    if (keys.toggle) {
      const ids = new Set(this.ids);

      if (!ids.delete(id)) {
        ids.add(id);
      }

      return new WorkspaceFileSelection(ids, id);
    }

    return new WorkspaceFileSelection(new Set([id]), id);
  }

  has(id: string): boolean
  {
    return this.ids.has(id);
  }

  files(files: readonly WorkspaceFile[]): WorkspaceFile[]
  {
    return files.filter((file) => this.ids.has(file.id));
  }
}
